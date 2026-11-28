/** Authentication & Authorization: đăng nhập + ma trận vai × route. */
import { JwtService } from '@nestjs/jwt';
import { bearer, createTestContext, PASSWORD, TestContext } from '../helpers';

type Who = 'anon' | 'cashier' | 'barista' | 'admin';

describe('Authentication', () => {
  let t: TestContext;
  beforeAll(async () => (t = await createTestContext()));
  afterAll(() => t.app.close());

  it('đăng nhập đúng → 200, có accessToken và thông tin vai', async () => {
    const res = await t.http().post('/api/auth/login').send({ username: 'thungan1', password: PASSWORD }).expect(200);
    expect(res.body.accessToken).toEqual(expect.any(String));
    expect(res.body.user).toMatchObject({ username: 'thungan1', role: 'CASHIER', counter: 'Quầy 1' });
  });

  it('sai mật khẩu và sai tên đăng nhập trả cùng một thông báo (không lộ tài khoản tồn tại)', async () => {
    const a = await t.http().post('/api/auth/login').send({ username: 'thungan1', password: 'sai' }).expect(401);
    const b = await t.http().post('/api/auth/login').send({ username: 'khong-co', password: 'sai' }).expect(401);
    expect(a.body.message).toBe(b.body.message);
  });

  it('thiếu field đăng nhập → 400', async () => {
    await t.http().post('/api/auth/login').send({ username: 'admin' }).expect(400);
  });

  it('GET /auth/me trả đúng người đang đăng nhập', async () => {
    const res = await t.http().get('/api/auth/me').set(bearer(t.tokens.barista)).expect(200);
    expect(res.body).toMatchObject({ username: 'phache', role: 'BARISTA' });
  });

  it('token hết hạn → 401', async () => {
    const expired = await t.app.get(JwtService).signAsync({ sub: 1, role: 'ADMIN' }, { expiresIn: -1 });
    await t.http().get('/api/auth/me').set(bearer(expired)).expect(401);
  });

  it('token ký bằng secret khác (giả mạo vai ADMIN) → 401', async () => {
    const forged = await new JwtService({ secret: 'attacker' }).signAsync({ sub: 1, role: 'ADMIN' });
    await t.http().patch('/api/products/1').set(bearer(forged)).send({ price: 1000 }).expect(401);
  });

  it('token alg=none → 401', async () => {
    const b64 = (o: object) => Buffer.from(JSON.stringify(o)).toString('base64url');
    const none = `${b64({ alg: 'none', typ: 'JWT' })}.${b64({ sub: 1, role: 'ADMIN' })}.`;
    await t.http().get('/api/auth/me').set(bearer(none)).expect(401);
  });
});

describe('Authorization - ma trận vai × route', () => {
  let t: TestContext;
  beforeAll(async () => (t = await createTestContext()));
  afterAll(() => t.app.close());

  // [mô tả, method, path, body, mã mong đợi cho anon / cashier / barista / admin]
  const matrix: [string, 'get' | 'post' | 'patch', string, object | undefined, Record<Who, number>][] = [
    ['xem món', 'get', '/api/products', undefined, { anon: 401, cashier: 200, barista: 200, admin: 200 }],
    ['thêm món', 'post', '/api/products', { name: 'Món mới', category: 'Trà', price: 1000 }, { anon: 401, cashier: 403, barista: 403, admin: 201 }],
    ['sửa giá', 'patch', '/api/products/2', { price: 29_000 }, { anon: 401, cashier: 403, barista: 403, admin: 200 }],
    ['tạo đơn', 'post', '/api/orders', { items: [{ productId: 1, size: 'M', qty: 1 }] }, { anon: 401, cashier: 201, barista: 403, admin: 201 }],
    ['xem đơn quầy pha', 'get', '/api/orders', undefined, { anon: 401, cashier: 200, barista: 200, admin: 200 }],
    ['xem tôi là ai', 'get', '/api/auth/me', undefined, { anon: 401, cashier: 200, barista: 200, admin: 200 }],
    ['health', 'get', '/api/health', undefined, { anon: 200, cashier: 200, barista: 200, admin: 200 }],
  ];

  const cases = matrix.flatMap(([label, method, path, body, expected]) =>
    (Object.keys(expected) as Who[]).map((who) => [label, who, method, path, body, expected[who]] as const),
  );

  it.each(cases)('%s - %s → %p', async (_label, who, method, path, body, status) => {
    let req = t.http()[method](path);
    if (who !== 'anon') req = req.set(bearer(t.tokens[who]));
    await (body ? req.send(body) : req).expect(status);
  });

  it('chuyển trạng thái đơn: thu ngân 403, pha chế 200', async () => {
    const { id } = (
      await t.http().post('/api/orders').set(bearer(t.tokens.cashier)).send({ items: [{ productId: 1, size: 'M', qty: 1 }] })
    ).body;
    await t.http().patch(`/api/orders/${id}/status`).set(bearer(t.tokens.cashier)).send({ status: 'PREPARING' }).expect(403);
    await t.http().patch(`/api/orders/${id}/status`).set(bearer(t.tokens.barista)).send({ status: 'PREPARING' }).expect(200);
  });

  it('API đối tác: thiếu key hoặc sai key → 401; JWT nhân viên không thay được partner key', async () => {
    const body = { source: 'SHOPEEFOOD', externalRef: 'a1', order: { items: [{ productId: 1, size: 'M', qty: 1 }] } };
    await t.http().post('/api/integrations/delivery-orders').send(body).expect(401);
    await t.http().post('/api/integrations/delivery-orders').set('x-partner-key', 'wrong').send(body).expect(401);
    await t.http().post('/api/integrations/delivery-orders').set(bearer(t.tokens.admin)).send(body).expect(401);
  });
});
