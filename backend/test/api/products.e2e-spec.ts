/** API + Integration: /api/products trên PostgreSQL test thật. */
import { bearer, createTestContext, TestContext } from '../helpers';

describe('API /api/products', () => {
  let t: TestContext;
  beforeAll(async () => (t = await createTestContext()));
  afterAll(() => t.app.close());

  it('GET trả món đang bán, sắp theo danh mục', async () => {
    const res = await t.http().get('/api/products').set(bearer(t.tokens.cashier)).expect(200);
    expect(res.body).toHaveLength(4);
    expect(res.body.every((p: { active: boolean }) => p.active)).toBe(true);
    expect(res.body[0]).toEqual(
      expect.objectContaining({ id: expect.any(Number), name: expect.any(String), price: expect.any(Number) }),
    );
  });

  it('admin ?all=1 thấy cả món ngừng bán', async () => {
    const res = await t.http().get('/api/products?all=1').set(bearer(t.tokens.admin)).expect(200);
    expect(res.body).toHaveLength(5);
  });

  it('thu ngân ?all=1 vẫn chỉ thấy món đang bán', async () => {
    const res = await t.http().get('/api/products?all=1').set(bearer(t.tokens.cashier)).expect(200);
    expect(res.body).toHaveLength(4);
  });

  it('POST tạo món, giá trị mặc định đúng, lưu vào DB', async () => {
    const res = await t
      .http()
      .post('/api/products')
      .set(bearer(t.tokens.admin))
      .send({ name: 'Trà vải', category: 'Trà', price: 39_000 })
      .expect(201);
    expect(res.body).toMatchObject({ name: 'Trà vải', price: 39_000, hasSizeL: true, active: true });
    await expect(t.prisma.product.findUnique({ where: { id: res.body.id } })).resolves.toMatchObject({ name: 'Trà vải' });
  });

  it.each([
    ['thiếu tên', { category: 'Trà', price: 10_000 }],
    ['tên rỗng', { name: '', category: 'Trà', price: 10_000 }],
    ['giá 0', { name: 'X', category: 'Trà', price: 0 }],
    ['giá âm', { name: 'X', category: 'Trà', price: -5 }],
    ['giá lẻ', { name: 'X', category: 'Trà', price: 10.5 }],
    ['giá là chuỗi', { name: 'X', category: 'Trà', price: '10000' }],
  ])('POST 400 khi %s', async (_l, body) => {
    await t.http().post('/api/products').set(bearer(t.tokens.admin)).send(body).expect(400);
  });

  it('PATCH sửa giá', async () => {
    const res = await t.http().patch('/api/products/2').set(bearer(t.tokens.admin)).send({ price: 30_000 }).expect(200);
    expect(res.body.price).toBe(30_000);
  });

  it('PATCH 404 khi món không tồn tại, 400 khi id không phải số', async () => {
    await t.http().patch('/api/products/9999').set(bearer(t.tokens.admin)).send({ price: 1000 }).expect(404);
    await t.http().patch('/api/products/abc').set(bearer(t.tokens.admin)).send({ price: 1000 }).expect(400);
  });
});
