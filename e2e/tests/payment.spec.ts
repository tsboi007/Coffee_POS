import AxeBuilder from '@axe-core/playwright';
import { createHmac } from 'node:crypto';
import { APIRequestContext, expect, Page, test } from '@playwright/test';
import { addToCart, login } from './helpers';

/** Must match SEPAY_WEBHOOK_SECRET in docker-compose.e2e.yml. */
const SEPAY_SECRET = process.env.E2E_SEPAY_SECRET ?? 'e2e-sepay-webhook-secret';
let sepayId = Date.now() % 1_000_000_000;

/**
 * Sends a webhook exactly like SePay (HMAC-SHA256 over "{timestamp}.{rawBody}").
 * Goes through the Next.js origin, like the production URL, so the rewrite must keep the raw body intact.
 */
async function sendSepay(request: APIRequestContext, content: string, amount: number) {
  const body = JSON.stringify({
    id: ++sepayId,
    gateway: 'Vietcombank',
    transactionDate: '2026-11-30 10:15:00',
    accountNumber: '0000000000',
    subAccount: '',
    code: null,
    content,
    transferType: 'in',
    description: 'KHACH HANG chuyen tien',
    transferAmount: amount,
    accumulated: 0,
    referenceCode: `FT${sepayId}`,
  });
  const ts = String(Math.floor(Date.now() / 1000));
  const signature = 'sha256=' + createHmac('sha256', SEPAY_SECRET).update(`${ts}.${body}`).digest('hex');
  const res = await request.post('/api/webhooks/sepay', {
    headers: { 'Content-Type': 'application/json', 'X-SePay-Timestamp': ts, 'X-SePay-Signature': signature },
    data: body,
  });
  expect(res.status(), await res.text()).toBe(200);
  expect(await res.json()).toEqual({ success: true });
}

async function audit(page: Page, label: string) {
  const result = await new AxeBuilder({ page }).withTags(['wcag2a', 'wcag2aa', 'wcag21a', 'wcag21aa']).analyze();
  const blocking = result.violations
    .filter((v) => v.impact === 'serious' || v.impact === 'critical')
    .map((v) => `${v.id} (${v.impact}): ${v.help} → ${v.nodes.map((n) => n.target.join(' ')).join(', ')}`);
  expect(blocking, `${label} có vi phạm a11y nghiêm trọng`).toEqual([]);
}

async function newOrder(page: Page, product: string): Promise<string> {
  await login(page, 'cashier');
  await addToCart(page, product, 'M', 1);
  await page.getByRole('button', { name: 'Thanh toán' }).click();
  await expect(page).toHaveURL(/\/receipt\/CP-\d{6}$/);
  return page.url().split('/').pop()!;
}

test.describe('Thanh toán chuyển khoản qua SePay', () => {
  test.describe.configure({ timeout: 90_000 });

  test('hoá đơn hiện QR; SePay báo đã nhận tiền → tự chuyển sang Đã thanh toán', async ({ page, request }) => {
    const code = await newOrder(page, 'Latte'); // 45.000đ
    const payment = page.getByRole('region', { name: 'Thanh toán' });
    const content = code.replace('-', '');

    await expect(payment.getByTestId('payment-status')).toHaveText('Chờ thanh toán');
    const qr = payment.getByRole('img', { name: `Mã QR chuyển khoản 45.000đ cho đơn ${code}` });
    await expect(qr).toHaveAttribute('src', new RegExp(`^https://vietqr\\.app/img\\?.*amount=45000.*des=${content}`));
    await expect(payment).toContainText(content);
    await audit(page, 'receipt-qr');

    await sendSepay(request, `${content} chuyen tien`, 45_000);

    // Receipt polls every 3s - no reload
    await expect(payment.getByTestId('payment-status')).toHaveText('Đã thanh toán', { timeout: 15_000 });
    await expect(payment).toContainText('Đã nhận 45.000đ · Chuyển khoản');
    await expect(qr).toHaveCount(0);
    await expect(page.locator('article')).toContainText('ĐÃ THANH TOÁN · CHUYỂN KHOẢN');
  });

  test('chuyển thiếu → cảnh báo; chủ quán thấy ở Giao dịch → Cần kiểm tra', async ({ browser, request }) => {
    // Separate contexts = separate cookie jars; axe also requires pages from browser.newContext().
    const cashier = await (await browser.newContext()).newPage();
    const code = await newOrder(cashier, 'Bạc xỉu'); // 32.000đ
    const payment = cashier.getByRole('region', { name: 'Thanh toán' });

    await sendSepay(request, code.replace('-', ''), 30_000);
    await expect(payment.getByTestId('payment-status')).toHaveText('Chuyển khoản thiếu', { timeout: 15_000 });
    await expect(payment.getByRole('alert')).toContainText('Khách còn thiếu 2.000đ');
    await expect(payment.getByRole('img', { name: /Mã QR chuyển khoản 2\.000đ/ })).toBeVisible();

    await sendSepay(request, 'chuyen tien khong ghi ma don', 15_000);

    const admin = await (await browser.newContext()).newPage();
    await login(admin, 'admin');
    await admin.getByRole('link', { name: 'Giao dịch' }).click();
    await expect(admin.getByRole('heading', { level: 1, name: 'Giao dịch SePay' })).toBeVisible();
    await admin.getByRole('button', { name: 'Cần kiểm tra' }).click();
    await expect(admin.getByRole('row', { name: new RegExp(code) })).toContainText('Chuyển khoản thiếu');
    await expect(admin.getByRole('row', { name: /chuyen tien khong ghi ma don/ })).toContainText('Không khớp đơn');
    await audit(admin, 'payments');

    // Owner settles by hand from the receipt
    await admin.getByRole('row', { name: new RegExp(code) }).getByRole('link', { name: code }).click();
    await admin.getByRole('button', { name: 'Đã xử lý xong khoản lệch' }).click();
    await expect(admin.getByTestId('payment-status')).toHaveText('Đã thanh toán');
  });

  test('khách trả tiền mặt → thu ngân bấm Đã thu tiền mặt', async ({ page }) => {
    await newOrder(page, 'Croissant');
    await page.getByRole('button', { name: 'Đã thu tiền mặt' }).click();
    await expect(page.getByTestId('payment-status')).toHaveText('Đã thanh toán');
    await expect(page.getByRole('region', { name: 'Thanh toán' })).toContainText('Tiền mặt');
  });

  test('webhook giả mạo (sai chữ ký) bị từ chối', async ({ request }) => {
    const res = await request.post('/api/webhooks/sepay', {
      headers: { 'X-SePay-Timestamp': String(Math.floor(Date.now() / 1000)), 'X-SePay-Signature': 'sha256=' + '0'.repeat(64) },
      data: { id: 1, transferType: 'in', transferAmount: 1_000_000, content: 'CP000001' },
    });
    expect(res.status()).toBe(401);
  });
});
