import { expect, test } from '@playwright/test';
import { addToCart, appAlert, login } from './helpers';

test.describe('Luồng bán hàng UC02 → UC06 → UC08', () => {
  test('thu ngân bán đơn, in hóa đơn; pha chế nhận và xử lý đơn', async ({ browser }) => {
    // --- Thu ngân ---
    const cashier = await browser.newPage();
    await login(cashier, 'cashier');
    await addToCart(cashier, 'Latte', 'L', 2);
    await addToCart(cashier, 'Cà phê sữa đá', 'M', 1);

    const cart = cashier.getByRole('complementary', { name: 'Đơn hiện tại' });
    await expect(cart).toContainText('131.000đ'); // 2×51.000 + 29.000
    await cashier.getByRole('button', { name: 'Thanh toán' }).click();

    await expect(cashier).toHaveURL(/\/receipt\/CP-\d{6}$/);
    const code = cashier.url().split('/').pop()!;
    const receipt = cashier.locator('article');
    await expect(receipt).toContainText(code);
    await expect(receipt).toContainText('Latte (L)');
    await expect(receipt).toContainText('131.000đ');
    await expect(receipt).toContainText('Lan · Quầy 1');

    await cashier.getByRole('link', { name: 'Đơn mới' }).click();
    await expect(cashier).toHaveURL(/\/checkout$/);
    await expect(cashier.getByText(/Chưa có món nào/)).toBeVisible();

    // --- Pha chế ---
    const barista = await browser.newPage();
    await login(barista, 'barista');
    const pending = barista.getByRole('region', { name: 'Chờ pha' });
    const card = pending.locator('article', { hasText: code });
    await expect(card).toContainText('2× Latte · L');
    await card.getByRole('button', { name: 'Bắt đầu pha' }).click();

    await expect(barista.getByRole('region', { name: 'Đang pha' }).locator('article', { hasText: code })).toBeVisible();
    await barista.getByRole('region', { name: 'Đang pha' }).locator('article', { hasText: code })
      .getByRole('button', { name: 'Xong' }).click();
    await barista.getByRole('region', { name: 'Đã xong' }).locator('article', { hasText: code })
      .getByRole('button', { name: 'Đã giao' }).click();
    await expect(barista.locator('article', { hasText: code })).toHaveCount(0);
  });

  test('B2 trên giao diện: số lượng 0 bị chặn trước khi gửi', async ({ page }) => {
    await login(page, 'cashier');
    await page.getByRole('button', { name: /^Bạc xỉu/ }).click();
    await page.getByLabel(/Số lượng/).fill('0');
    await expect(appAlert(page)).toContainText('từ 1 đến 50');
    await expect(page.getByRole('button', { name: 'Thêm vào đơn' })).toBeDisabled();
  });
});
