/** UC thanh toán chuyển khoản: webhook SePay (HMAC) → khớp đơn → cập nhật trạng thái thanh toán. */
import { signSepayPayload } from '../../src/payments/sepay-signature';
import { bearer, createTestContext, resetDatabase, TestContext } from '../helpers';

const SECRET = process.env.SEPAY_WEBHOOK_SECRET as string;
const LATTE_M = 45_000; // fixture product 1

let seq = 1000;
function payload(over: Record<string, unknown> = {}) {
  return {
    id: ++seq,
    gateway: 'Vietcombank',
    transactionDate: '2026-11-30 10:15:00',
    accountNumber: '0000000000',
    subAccount: '',
    code: 'CP000001',
    content: 'CP000001 thanh toan',
    transferType: 'in',
    description: 'NGUYEN VAN A chuyen tien',
    transferAmount: LATTE_M,
    accumulated: 0,
    referenceCode: 'FT26334000001',
    ...over,
  };
}

describe('SePay webhook + thanh toán', () => {
  let t: TestContext;
  beforeAll(async () => (t = await createTestContext()));
  afterAll(() => t.app.close());

  beforeEach(async () => {
    await resetDatabase(t.prisma);
  });

  /** Sends `body` exactly as SePay would: raw JSON string signed with the shared secret. */
  function send(body: unknown, opts: { secret?: string; timestamp?: number; signature?: string } = {}) {
    const raw = JSON.stringify(body);
    const ts = opts.timestamp ?? Math.floor(Date.now() / 1000);
    return t
      .http()
      .post('/api/webhooks/sepay')
      .set('Content-Type', 'application/json')
      .set('X-SePay-Timestamp', String(ts))
      .set('X-SePay-Signature', opts.signature ?? signSepayPayload(opts.secret ?? SECRET, ts, raw))
      .send(raw);
  }

  async function createOrder(qty = 1) {
    const res = await t
      .http()
      .post('/api/orders')
      .set(bearer(t.tokens.cashier))
      .send({ items: [{ productId: 1, size: 'M', qty }] })
      .expect(201);
    expect(res.body.paymentStatus).toBe('UNPAID');
    return res.body as { id: number; code: string; total: number };
  }

  const getOrder = (code: string) => t.prisma.order.findUniqueOrThrow({ where: { code } });

  describe('xác thực chữ ký', () => {
    it('thiếu chữ ký → 401, không lưu gì', async () => {
      await t.http().post('/api/webhooks/sepay').send(payload()).expect(401);
      expect(await t.prisma.sepayTransaction.count()).toBe(0);
    });

    it('ký bằng secret khác → 401', async () => {
      await send(payload(), { secret: 'attacker-secret' }).expect(401);
    });

    it('timestamp quá 5 phút (replay) → 401', async () => {
      await send(payload(), { timestamp: Math.floor(Date.now() / 1000) - 600 }).expect(401);
    });

    it('sửa body sau khi ký (đổi số tiền) → 401', async () => {
      const original = payload();
      const ts = Math.floor(Date.now() / 1000);
      const signature = signSepayPayload(SECRET, ts, JSON.stringify(original));
      await send({ ...original, transferAmount: 999_999_999 }, { timestamp: ts, signature }).expect(401);
      expect(await t.prisma.sepayTransaction.count()).toBe(0);
    });

    it('chưa cấu hình SEPAY_WEBHOOK_SECRET → 503 để SePay gửi lại sau', async () => {
      const saved = process.env.SEPAY_WEBHOOK_SECRET;
      delete process.env.SEPAY_WEBHOOK_SECRET;
      try {
        await send(payload()).expect(503);
      } finally {
        process.env.SEPAY_WEBHOOK_SECRET = saved;
      }
    });

    it('chữ ký đúng nhưng dữ liệu sai định dạng → 400', async () => {
      await send(payload({ transactionDate: '30/11/2026' })).expect(400);
      await send(payload({ transferType: 'sideways' })).expect(400);
      await send(payload({ transferAmount: -1 })).expect(400);
    });
  });

  describe('khớp đơn', () => {
    it('chuyển đủ tiền → 200 {"success": true}, đơn Đã thanh toán (chuyển khoản)', async () => {
      const order = await createOrder();
      const res = await send(payload()).expect(200);
      expect(res.body).toEqual({ success: true });

      const o = await getOrder(order.code);
      expect(o).toMatchObject({ paymentStatus: 'PAID', paymentMethod: 'BANK_TRANSFER', paidAmount: LATTE_M });
      expect(o.paidAt).toBeInstanceOf(Date);
      const tx = await t.prisma.sepayTransaction.findFirstOrThrow();
      expect(tx).toMatchObject({ matchResult: 'MATCHED', orderId: order.id, transferAmount: LATTE_M });
      expect(tx.transactionDate.toISOString()).toBe('2026-11-30T03:15:00.000Z');
    });

    it('SePay gửi lại cùng giao dịch (cùng id) → vẫn 200, không cộng tiền hai lần', async () => {
      const order = await createOrder();
      const p = payload({ transferAmount: 20_000 });
      await send(p).expect(200);
      const again = await send(p).expect(200);
      expect(again.body).toEqual({ success: true });
      expect((await getOrder(order.code)).paidAmount).toBe(20_000);
      expect(await t.prisma.sepayTransaction.count()).toBe(1);
    });

    it('chuyển thiếu → Chuyển khoản thiếu; chuyển thêm phần còn lại → Đã thanh toán', async () => {
      const order = await createOrder();
      await send(payload({ transferAmount: 40_000 })).expect(200);
      expect(await getOrder(order.code)).toMatchObject({ paymentStatus: 'UNDERPAID', paidAmount: 40_000, paidAt: null });

      await send(payload({ transferAmount: 5_000 })).expect(200);
      expect(await getOrder(order.code)).toMatchObject({ paymentStatus: 'PAID', paidAmount: LATTE_M });
    });

    it('chuyển dư → Chuyển khoản dư (cần kiểm tra)', async () => {
      const order = await createOrder();
      await send(payload({ transferAmount: 50_000 })).expect(200);
      expect(await getOrder(order.code)).toMatchObject({ paymentStatus: 'OVERPAID', paidAmount: 50_000 });
    });

    it('nhiều giao dịch đồng thời cho cùng đơn → cộng đúng tổng', async () => {
      const order = await createOrder(2); // 90.000đ
      await Promise.all([15_000, 15_000, 30_000, 30_000].map((amount) => send(payload({ transferAmount: amount })).expect(200)));
      expect(await getOrder(order.code)).toMatchObject({ paymentStatus: 'PAID', paidAmount: 90_000 });
    });

    it('SePay không tách được mã (code=null) → tìm mã đơn trong nội dung', async () => {
      const order = await createOrder();
      await send(payload({ code: null, content: 'MBVCB.987.CP000001.chuyen tien' })).expect(200);
      expect((await getOrder(order.code)).paymentStatus).toBe('PAID');
    });

    it('không có mã đơn hoặc mã không tồn tại → lưu "Không khớp đơn", vẫn trả 200', async () => {
      await createOrder();
      await send(payload({ code: null, content: 'chuyen tien cafe' })).expect(200);
      await send(payload({ code: 'CP000999', content: 'CP000999' })).expect(200);
      const rows = await t.prisma.sepayTransaction.findMany();
      expect(rows.map((r) => r.matchResult)).toEqual(['NO_ORDER', 'NO_ORDER']);
      expect((await getOrder('CP-000001')).paymentStatus).toBe('UNPAID');
    });

    it('giao dịch tiền ra → chỉ lưu, không đụng đơn', async () => {
      const order = await createOrder();
      await send(payload({ transferType: 'out' })).expect(200);
      expect((await getOrder(order.code)).paymentStatus).toBe('UNPAID');
      expect((await t.prisma.sepayTransaction.findFirstOrThrow()).matchResult).toBe('OUTGOING');
    });
  });

  describe('mã QR', () => {
    const ACCOUNT = { SEPAY_BANK: 'Vietcombank', SEPAY_ACCOUNT_NUMBER: '0000000000', SEPAY_ACCOUNT_NAME: 'COFFEEPOS TEST' };
    beforeEach(() => Object.assign(process.env, ACCOUNT));
    afterEach(() => Object.keys(ACCOUNT).forEach((k) => delete process.env[k]));

    it('thu ngân lấy QR: đúng số tiền, nội dung là mã đơn không gạch', async () => {
      const order = await createOrder();
      const res = await t.http().get(`/api/payments/qr/${order.code}`).set(bearer(t.tokens.cashier)).expect(200);
      expect(res.body).toMatchObject({ orderCode: order.code, amount: LATTE_M, content: 'CP000001', bank: 'Vietcombank' });
      const url = new URL(res.body.qrUrl);
      expect(url.searchParams.get('amount')).toBe(String(LATTE_M));
      expect(url.searchParams.get('des')).toBe('CP000001');
    });

    it('đã chuyển thiếu → QR chỉ còn số tiền còn thiếu; trả đủ → không còn QR', async () => {
      const order = await createOrder();
      await send(payload({ transferAmount: 40_000 })).expect(200);
      const partial = await t.http().get(`/api/payments/qr/${order.code}`).set(bearer(t.tokens.cashier)).expect(200);
      expect(partial.body.amount).toBe(5_000);
      await send(payload({ transferAmount: 5_000 })).expect(200);
      const done = await t.http().get(`/api/payments/qr/${order.code}`).set(bearer(t.tokens.cashier)).expect(200);
      expect(done.body).toMatchObject({ amount: 0, qrUrl: null });
    });

    it('pha chế không xem được QR; chưa đăng nhập → 401; đơn không tồn tại → 404', async () => {
      const order = await createOrder();
      await t.http().get(`/api/payments/qr/${order.code}`).set(bearer(t.tokens.barista)).expect(403);
      await t.http().get(`/api/payments/qr/${order.code}`).expect(401);
      await t.http().get('/api/payments/qr/CP-999999').set(bearer(t.tokens.cashier)).expect(404);
    });

    it('chưa cấu hình tài khoản nhận tiền → 503', async () => {
      delete process.env.SEPAY_ACCOUNT_NUMBER;
      const order = await createOrder();
      await t.http().get(`/api/payments/qr/${order.code}`).set(bearer(t.tokens.cashier)).expect(503);
    });
  });

  describe('thu tiền mặt / xử lý thanh toán lệch', () => {
    it('thu ngân bấm Đã thu tiền mặt → Đã thanh toán (tiền mặt); bấm lần nữa → 400', async () => {
      const order = await createOrder();
      const res = await t.http().patch(`/api/orders/${order.id}/payment`).set(bearer(t.tokens.cashier)).send({ action: 'CASH' }).expect(200);
      expect(res.body).toMatchObject({ paymentStatus: 'PAID', paymentMethod: 'CASH', paidAmount: LATTE_M });
      await t.http().patch(`/api/orders/${order.id}/payment`).set(bearer(t.tokens.cashier)).send({ action: 'CASH' }).expect(400);
    });

    it('đã trả tiền mặt rồi khách lại chuyển khoản → Chuyển khoản dư', async () => {
      const order = await createOrder();
      await t.http().patch(`/api/orders/${order.id}/payment`).set(bearer(t.tokens.cashier)).send({ action: 'CASH' }).expect(200);
      await send(payload()).expect(200);
      expect(await getOrder(order.code)).toMatchObject({ paymentStatus: 'OVERPAID', paidAmount: 2 * LATTE_M });
    });

    it('chỉ chủ quán được xác nhận xử lý khoản lệch', async () => {
      const order = await createOrder();
      await send(payload({ transferAmount: 50_000 })).expect(200);
      await t.http().patch(`/api/orders/${order.id}/payment`).set(bearer(t.tokens.cashier)).send({ action: 'RESOLVE' }).expect(403);
      const res = await t.http().patch(`/api/orders/${order.id}/payment`).set(bearer(t.tokens.admin)).send({ action: 'RESOLVE' }).expect(200);
      expect(res.body).toMatchObject({ paymentStatus: 'PAID', paidAmount: 50_000 });
      // Đơn đã ổn → không xử lý lại được
      await t.http().patch(`/api/orders/${order.id}/payment`).set(bearer(t.tokens.admin)).send({ action: 'RESOLVE' }).expect(400);
    });

    it('pha chế không đổi được thanh toán; action lạ → 400; đơn không tồn tại → 404', async () => {
      const order = await createOrder();
      await t.http().patch(`/api/orders/${order.id}/payment`).set(bearer(t.tokens.barista)).send({ action: 'CASH' }).expect(403);
      await t.http().patch(`/api/orders/${order.id}/payment`).set(bearer(t.tokens.cashier)).send({ action: 'FREE' }).expect(400);
      await t.http().patch('/api/orders/99999/payment').set(bearer(t.tokens.cashier)).send({ action: 'CASH' }).expect(404);
    });
  });

  describe('trang Giao dịch SePay', () => {
    it('chủ quán xem và lọc giao dịch; thu ngân/pha chế bị chặn', async () => {
      await createOrder();
      await send(payload()).expect(200);
      await send(payload({ code: null, content: 'khong ro' })).expect(200);

      const all = await t.http().get('/api/payments/sepay').set(bearer(t.tokens.admin)).expect(200);
      expect(all.body).toHaveLength(2);
      const noOrder = await t.http().get('/api/payments/sepay?result=NO_ORDER').set(bearer(t.tokens.admin)).expect(200);
      expect(noOrder.body).toHaveLength(1);
      expect(noOrder.body[0]).toMatchObject({ content: 'khong ro', order: null });
      const matched = await t.http().get('/api/payments/sepay?result=MATCHED').set(bearer(t.tokens.admin)).expect(200);
      expect(matched.body[0].order).toMatchObject({ code: 'CP-000001', paymentStatus: 'PAID' });

      await t.http().get('/api/payments/sepay').set(bearer(t.tokens.cashier)).expect(403);
      await t.http().get('/api/payments/sepay').set(bearer(t.tokens.barista)).expect(403);
      await t.http().get('/api/payments/sepay?result=HACK').set(bearer(t.tokens.admin)).expect(400);
    });
  });
});
