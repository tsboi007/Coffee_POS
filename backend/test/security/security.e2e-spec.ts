/** Security testing cấp ứng dụng. Kiểm tra dependency bằng `npm audit` trong CI. */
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

  // Lỗ hổng đã biết - ghi lại để theo dõi trong TEST_CHECKLIST.md, chưa sửa trong phạm vi bài này
  it.todo('GAP: chưa giới hạn số lần đăng nhập sai (brute-force) - cần @nestjs/throttler');
  it.todo('GAP: chưa có security headers (helmet: CSP, X-Frame-Options, HSTS)');
  it.todo('GAP: JWT_SECRET có giá trị mặc định khi thiếu biến môi trường - nên bắt buộc khi production');
});
