/**
 * Regression suite - mỗi test khóa một lỗi thật hoặc một thay đổi nghiệp vụ đã biết.
 * Không được xóa/skip test ở đây nếu chưa có quyết định từ chủ quán.
 */
import { bearer, createTestContext, TestContext } from '../helpers';

describe('Regression', () => {
  let t: TestContext;
  beforeAll(async () => (t = await createTestContext()));
  afterAll(() => t.app.close());

  const order = (body: object, token?: string) => {
    const r = t.http().post('/api/orders');
    return (token ? r.set(bearer(token)) : r).send(body);
  };
  const oneLatte = { items: [{ productId: 1, size: 'M', qty: 1 }] };

  describe('B1 - POST /api/orders không gọi authorize()', () => {
    it('không token → 401 và không có đơn nào được lưu', async () => {
      const before = await t.prisma.order.count();
      await order(oneLatte).expect(401);
      await expect(t.prisma.order.count()).resolves.toBe(before);
    });
  });

  describe('B2 - qty âm vẫn trả 201', () => {
    it.each([-1, -50, 0, 51, 1000])('qty = %p → 400', async (qty) => {
      await order({ items: [{ productId: 1, size: 'M', qty }] }, t.tokens.cashier).expect(400);
    });

    it('một dòng sai trong đơn nhiều dòng → cả đơn bị từ chối', async () => {
      const before = await t.prisma.order.count();
      await order(
        { items: [{ productId: 1, size: 'M', qty: 2 }, { productId: 2, size: 'M', qty: -1 }] },
        t.tokens.cashier,
      ).expect(400);
      await expect(t.prisma.order.count()).resolves.toBe(before);
    });
  });

  describe('B3 - tổng tiền lấy price do trình duyệt gửi', () => {
    it('price/total giả bị bỏ qua, tổng tính theo giá DB', async () => {
      const res = await order({ items: [{ productId: 1, size: 'M', qty: 2, price: 1 }], total: 2 }, t.tokens.cashier).expect(201);
      expect(res.body.total).toBe(90_000);
      expect(res.body.items[0].unitPrice).toBe(45_000);
    });
  });

  describe('Δ - Size L cộng 6.000đ', () => {
    it('Latte L = 51.000đ, Latte S/M = 45.000đ', async () => {
      const res = await order(
        { items: [{ productId: 1, size: 'L', qty: 1 }, { productId: 1, size: 'S', qty: 1 }, { productId: 1, size: 'M', qty: 1 }] },
        t.tokens.cashier,
      ).expect(201);
      expect(res.body.items.map((i: { unitPrice: number }) => i.unitPrice)).toEqual([51_000, 45_000, 45_000]);
      expect(res.body.total).toBe(141_000);
    });
  });

  describe('Q1 - Sửa giá xong làm sao biết không tính sai?', () => {
    it('admin sửa giá → đơn mới dùng giá mới, size L vẫn +6.000đ', async () => {
      await t.http().patch('/api/products/1').set(bearer(t.tokens.admin)).send({ price: 48_000 }).expect(200);
      const res = await order({ items: [{ productId: 1, size: 'L', qty: 2 }] }, t.tokens.cashier).expect(201);
      expect(res.body.total).toBe(108_000);
    });
  });

  describe('Luật: đơn phải có ít nhất một món', () => {
    it('items rỗng → 400', async () => {
      await order({ items: [] }, t.tokens.cashier).expect(400);
    });
  });

  describe('Luật: chỉ admin được sửa giá', () => {
    it('thu ngân sửa giá → 403, giá trong DB không đổi', async () => {
      const before = await t.prisma.product.findUnique({ where: { id: 2 } });
      await t.http().patch('/api/products/2').set(bearer(t.tokens.cashier)).send({ price: 1 }).expect(403);
      await expect(t.prisma.product.findUnique({ where: { id: 2 } })).resolves.toMatchObject({ price: before?.price });
    });
  });
});
