/** Security testing cấp ứng dụng. Kiểm tra dependency bằng `npm audit` trong CI. */
import request from 'supertest';
import { bearer, createTestContext, PASSWORD, TestContext } from '../helpers';

describe('Security', () => {
  let t: TestContext;
  beforeAll(async () => (t = await createTestContext()));
  afterAll(() => t.app.close());

  it('không bao giờ trả passwordHash ra ngoài', async () => {
    const login = await t.http().post('/api/auth/login').send({ username: 'admin', password: PASSWORD }).expect(200);
    const me = await t.http().get('/api/auth/me').set(bearer(t.tokens.admin)).expect(200);
    const order = await t.http().post('/api/orders').set(bearer(t.tokens.admin)).send({ items: [{ productId: 1, size: 'M', qty: 1 }] });
    const receipt = await t.http().get(`/api/orders/${order.body.code}`).set(bearer(t.tokens.admin)).expect(200);
    for (const body of [login.body, me.body, receipt.body]) {
      expect(JSON.stringify(body)).not.toMatch(/passwordHash|password_hash|\$2[aby]\$/);
    }
  });

  it.each(["' OR '1'='1", "admin'--", '{"$ne": null}'])('chuỗi kiểu SQL injection ở username → 401, không 500: %p', async (u) => {
    await t.http().post('/api/auth/login').send({ username: u, password: "' OR '1'='1" }).expect(401);
  });

  it('username dạng object (NoSQL-style) → 400', async () => {
    await t.http().post('/api/auth/login').send({ username: { $ne: null }, password: 'x' }).expect(400);
  });

  it('mass assignment khi tạo đơn: total/status/cashierId/code do client gửi đều bị bỏ qua', async () => {
    const res = await t
      .http()
      .post('/api/orders')
      .set(bearer(t.tokens.cashier))
      .send({
        items: [{ productId: 1, size: 'M', qty: 1, price: 1, unitPrice: 1, lineTotal: 1 }],
        total: 1,
        status: 'SERVED',
        cashierId: 999,
        code: 'HACK-1',
        source: 'GRABFOOD',
      })
      .expect(201);
    expect(res.body).toMatchObject({ total: 45_000, status: 'PENDING', source: 'COUNTER' });
    expect(res.body.code).toMatch(/^CP-/);
    expect(res.body.cashierId).not.toBe(999);
  });

  it('mass assignment khi tạo món: id/createdAt do client gửi bị bỏ qua', async () => {
    const res = await t
      .http()
      .post('/api/products')
      .set(bearer(t.tokens.admin))
      .send({ id: 1, name: 'Món an toàn', category: 'Trà', price: 10_000, createdAt: '2000-01-01' })
      .expect(201);
    expect(res.body.id).not.toBe(1);
    expect(new Date(res.body.createdAt).getFullYear()).toBeGreaterThan(2000);
  });

  it('chuỗi HTML/script lưu nguyên văn dạng text (React tự escape khi hiển thị)', async () => {
    const xss = '<img src=x onerror=alert(1)>';
    const res = await t.http().post('/api/products').set(bearer(t.tokens.admin)).send({ name: xss, category: 'Trà', price: 1000 }).expect(201);
    expect(res.body.name).toBe(xss);
    expect(res.headers['content-type']).toMatch(/application\/json/);
  });

  it('chặn đơn quá lớn (> 100 dòng món)', async () => {
    const items = Array.from({ length: 101 }, () => ({ productId: 1, size: 'M', qty: 1 }));
    await t.http().post('/api/orders').set(bearer(t.tokens.cashier)).send({ items }).expect(400);
  });

  it('lỗi 500 không lộ stack trace', async () => {
    const res = await t.http().get('/api/orders/%E0%A4%A').set(bearer(t.tokens.cashier));
    expect(JSON.stringify(res.body)).not.toMatch(/at .*\.ts:\d+|node_modules/);
  });

  it('security headers (helmet): nosniff, chống clickjacking, CSP, HSTS, ẩn X-Powered-By', async () => {
    const res = await t.http().get('/api/health').expect(200);
    expect(res.headers['x-content-type-options']).toBe('nosniff');
    expect(res.headers['x-frame-options']).toBe('SAMEORIGIN');
    expect(res.headers['content-security-policy']).toMatch(/default-src 'self'/);
    expect(res.headers['content-security-policy']).toMatch(/frame-ancestors 'self'/);
    expect(res.headers['strict-transport-security']).toMatch(/max-age=\d+/);
    expect(res.headers['referrer-policy']).toBe('no-referrer');
    expect(res.headers['x-powered-by']).toBeUndefined();
  });

  it('đăng nhập đặt JWT vào cookie httpOnly + SameSite=Strict, chỉ gửi cho /api', async () => {
    const res = await t.http().post('/api/auth/login').send({ username: 'admin', password: PASSWORD }).expect(200);
    const cookie = ([] as string[]).concat(res.headers['set-cookie'] ?? []).find((c) => c.startsWith('coffeepos_token='));
    expect(cookie).toBeDefined();
    expect(cookie).toMatch(/HttpOnly/i);
    expect(cookie).toMatch(/SameSite=Strict/i);
    expect(cookie).toMatch(/Path=\/api(;|$)/);
  });

  it('cookie phiên dùng được thay Bearer; đăng xuất xoá cookie', async () => {
    const agent = request.agent(t.app.getHttpServer());
    await agent.post('/api/auth/login').send({ username: 'thungan1', password: PASSWORD }).expect(200);
    const me = await agent.get('/api/auth/me').expect(200);
    expect(me.body.username).toBe('thungan1');
    const out = await agent.post('/api/auth/logout').expect(204);
    expect(String(out.headers['set-cookie'])).toMatch(/coffeepos_token=;.*Expires=Thu, 01 Jan 1970/);
    await agent.get('/api/auth/me').expect(401);
  });

  it('cookie giả mạo → 401', async () => {
    await t.http().get('/api/auth/me').set('Cookie', 'coffeepos_token=khong-hop-le').expect(401);
  });
});

describe('Security - chống dò mật khẩu (rate limit đăng nhập)', () => {
  let t: TestContext;
  const saved = process.env.LOGIN_RATE_LIMIT;
  beforeAll(async () => {
    process.env.LOGIN_RATE_LIMIT = '3';
    t = await createTestContext(); // context tự đăng nhập 1 lần cho mỗi user
  });
  afterAll(async () => {
    process.env.LOGIN_RATE_LIMIT = saved;
    await t.app.close();
  });

  it('quá 3 lần/phút cho cùng một tài khoản → 429, kể cả khi đúng mật khẩu', async () => {
    const attempt = (password: string) => t.http().post('/api/auth/login').send({ username: 'thungan1', password });
    await attempt('sai-1').expect(401); // lần 2 (lần 1 là lúc dựng context)
    await attempt('sai-2').expect(401); // lần 3
    const blocked = await attempt('sai-3').expect(429);
    expect(blocked.headers['retry-after']).toBeDefined();
    await attempt(PASSWORD).expect(429);
  });

  it('đếm theo tên đăng nhập (không phân biệt hoa thường), tài khoản khác không bị ảnh hưởng', async () => {
    await t.http().post('/api/auth/login').send({ username: 'THUNGAN1', password: PASSWORD }).expect(429);
    await t.http().post('/api/auth/login').send({ username: 'admin', password: PASSWORD }).expect(200);
  });

});
