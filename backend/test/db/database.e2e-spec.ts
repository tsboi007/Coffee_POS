/** Database testing: migration, ràng buộc, chụp giá lúc bán, seed idempotent. */
import { execSync } from 'child_process';
import { Prisma } from '@prisma/client';
import { bearer, createTestContext, TestContext } from '../helpers';

describe('Database', () => {
  let t: TestContext;
  beforeAll(async () => (t = await createTestContext()));
  afterAll(() => t.app.close());

  it('migration đã áp đầy đủ, không có migration lỗi', async () => {
    const rows = await t.prisma.$queryRaw<{ migration_name: string; finished_at: Date | null }[]>`
      SELECT migration_name, finished_at FROM _prisma_migrations`;
    expect(rows.length).toBeGreaterThan(0);
    expect(rows.every((r) => r.finished_at !== null)).toBe(true);
  });

  it('có đủ 4 bảng nghiệp vụ', async () => {
    const tables = await t.prisma.$queryRaw<{ tablename: string }[]>`
      SELECT tablename FROM pg_tables WHERE schemaname = 'public'`;
    expect(tables.map((r) => r.tablename)).toEqual(
      expect.arrayContaining(['users', 'products', 'orders', 'order_items']),
    );
  });

  it('username là duy nhất', async () => {
    await expect(
      t.prisma.user.create({ data: { username: 'admin', passwordHash: 'x', fullName: 'Trùng', role: 'ADMIN' } }),
    ).rejects.toMatchObject({ code: 'P2002' });
  });

  it('mã đơn là duy nhất', async () => {
    await t.prisma.order.create({ data: { code: 'DUP-1', total: 1 } });
    await expect(t.prisma.order.create({ data: { code: 'DUP-1', total: 1 } })).rejects.toBeInstanceOf(
      Prisma.PrismaClientKnownRequestError,
    );
  });

  it('không xóa được món đã có trong đơn (FK RESTRICT) - giữ lịch sử bán hàng', async () => {
    await t.http().post('/api/orders').set(bearer(t.tokens.cashier)).send({ items: [{ productId: 3, size: 'M', qty: 1 }] }).expect(201);
    await expect(t.prisma.product.delete({ where: { id: 3 } })).rejects.toMatchObject({ code: 'P2003' });
  });

  it('xóa đơn thì xóa luôn các dòng món (CASCADE)', async () => {
    const { id } = (
      await t.http().post('/api/orders').set(bearer(t.tokens.cashier)).send({ items: [{ productId: 1, size: 'M', qty: 2 }] })
    ).body;
    await t.prisma.order.delete({ where: { id } });
    await expect(t.prisma.orderItem.count({ where: { orderId: id } })).resolves.toBe(0);
  });

  it('đơn cũ giữ nguyên giá lúc bán sau khi admin sửa giá', async () => {
    const before = (
      await t.http().post('/api/orders').set(bearer(t.tokens.cashier)).send({ items: [{ productId: 2, size: 'L', qty: 1 }] })
    ).body;
    expect(before.total).toBe(35_000);

    await t.http().patch('/api/products/2').set(bearer(t.tokens.admin)).send({ price: 31_000 }).expect(200);

    const stored = await t.prisma.order.findUnique({ where: { id: before.id }, include: { items: true } });
    expect(stored?.total).toBe(35_000);
    expect(stored?.items[0]).toMatchObject({ unitPrice: 35_000, productName: 'Cà phê sữa đá' });
  });

  it('seed chạy 2 lần không tạo dữ liệu trùng', async () => {
    await t.prisma.$executeRawUnsafe('TRUNCATE TABLE order_items, orders, products, users RESTART IDENTITY CASCADE');
    const run = () =>
      execSync('npx ts-node --transpile-only src/database/seed.ts', { stdio: 'pipe', env: process.env });
    run();
    const first = [await t.prisma.user.count(), await t.prisma.product.count()];
    run();
    const second = [await t.prisma.user.count(), await t.prisma.product.count()];
    expect(first).toEqual([4, 10]);
    expect(second).toEqual(first);
  }, 60_000);
});
