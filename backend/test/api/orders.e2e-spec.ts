/** API + Integration: đơn hàng, đơn app giao hàng, health - trên PostgreSQL test thật. */
import { bearer, createTestContext, TestContext } from '../helpers';

describe('API /api/orders', () => {
  let t: TestContext;
  beforeAll(async () => (t = await createTestContext()));
  afterAll(() => t.app.close());

  const create = (items: object[]) =>
    t.http().post('/api/orders').set(bearer(t.tokens.cashier)).send({ items });

  it('POST tạo đơn mẫu wireframe: 141.000đ, lưu orders + order_items', async () => {
    const res = await create([
      { productId: 2, size: 'M', qty: 2 },
      { productId: 1, size: 'L', qty: 1 },
      { productId: 3, size: 'M', qty: 1 },
    ]).expect(201);

    expect(res.body).toMatchObject({ code: expect.stringMatching(/^CP-\d{6}$/), total: 141_000, status: 'PENDING', counter: 'Quầy 1' });
    expect(res.body.items.map((i: { lineTotal: number }) => i.lineTotal)).toEqual([58_000, 51_000, 32_000]);

    const saved = await t.prisma.order.findUnique({ where: { code: res.body.code }, include: { items: true } });
    expect(saved?.items).toHaveLength(3);
    expect(saved?.cashierId).not.toBeNull();
  });

  it('mã đơn tăng dần và không trùng', async () => {
    const a = (await create([{ productId: 1, size: 'S', qty: 1 }]).expect(201)).body.code;
    const b = (await create([{ productId: 1, size: 'S', qty: 1 }]).expect(201)).body.code;
    expect(Number(b.slice(3))).toBe(Number(a.slice(3)) + 1);
  });

  it.each([
    ['size lạ', [{ productId: 1, size: 'XL', qty: 1 }]],
    ['qty chuỗi', [{ productId: 1, size: 'M', qty: '2' }]],
    ['món không tồn tại', [{ productId: 999, size: 'M', qty: 1 }]],
    ['món ngừng bán', [{ productId: 5, size: 'M', qty: 1 }]],
    ['size L cho món không có L', [{ productId: 4, size: 'L', qty: 1 }]],
  ])('POST 400 khi %s', async (_l, items) => {
    const res = await create(items).expect(400);
    expect(res.body.message).toBeDefined();
  });

  it('POST 400 khi thiếu items hoặc items không phải mảng', async () => {
    await t.http().post('/api/orders').set(bearer(t.tokens.cashier)).send({}).expect(400);
    await t.http().post('/api/orders').set(bearer(t.tokens.cashier)).send({ items: 'abc' }).expect(400);
  });

  it('GET /orders/:code trả hóa đơn kèm tên thu ngân; 404 khi sai mã', async () => {
    const { code } = (await create([{ productId: 1, size: 'M', qty: 1 }]).expect(201)).body;
    const res = await t.http().get(`/api/orders/${code}`).set(bearer(t.tokens.cashier)).expect(200);
    expect(res.body).toMatchObject({ code, total: 45_000, cashier: { fullName: 'Lan' } });
    await t.http().get('/api/orders/CP-999999').set(bearer(t.tokens.cashier)).expect(404);
  });

  it('luồng quầy pha: PENDING → PREPARING → READY → SERVED, lọc theo trạng thái', async () => {
    const { id } = (await create([{ productId: 1, size: 'M', qty: 1 }]).expect(201)).body;
    const patch = (status: string) =>
      t.http().patch(`/api/orders/${id}/status`).set(bearer(t.tokens.barista)).send({ status });

    await patch('READY').expect(400); // nhảy cóc
    await patch('PREPARING').expect(200);

    const preparing = await t.http().get('/api/orders?status=PREPARING').set(bearer(t.tokens.barista)).expect(200);
    expect(preparing.body.map((o: { id: number }) => o.id)).toContain(id);

    await patch('READY').expect(200);
    await patch('SERVED').expect(200);
    await patch('PENDING').expect(400); // quay lui

    const open = await t
      .http()
      .get('/api/orders?status=PENDING&status=PREPARING&status=READY')
      .set(bearer(t.tokens.barista))
      .expect(200);
    expect(open.body.map((o: { id: number }) => o.id)).not.toContain(id);
  });

  it('GET /orders?status=SAI → 400', async () => {
    await t.http().get('/api/orders?status=DONE').set(bearer(t.tokens.barista)).expect(400);
  });

  describe('UC07 POST /api/integrations/delivery-orders', () => {
    const body = {
      source: 'GRABFOOD',
      externalRef: '8812',
      order: { items: [{ productId: 1, size: 'L', qty: 2 }] },
    };

    it('nhận đơn GrabFood, tự tính giá theo DB, mã GRAB-…', async () => {
      const res = await t
        .http()
        .post('/api/integrations/delivery-orders')
        .set('x-partner-key', 'test-partner-key')
        .send(body)
        .expect(201);
      expect(res.body).toMatchObject({ code: 'GRAB-8812', source: 'GRABFOOD', total: 102_000, cashierId: null });
    });

    it('400 khi source không hợp lệ', async () => {
      await t
        .http()
        .post('/api/integrations/delivery-orders')
        .set('x-partner-key', 'test-partner-key')
        .send({ ...body, source: 'COUNTER', externalRef: 'x1' })
        .expect(400);
    });
  });

  it('GET /api/health công khai, báo DB up', async () => {
    const res = await t.http().get('/api/health').expect(200);
    expect(res.body).toMatchObject({ status: 'ok', db: 'up' });
  });
});
