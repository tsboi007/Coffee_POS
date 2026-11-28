import AxeBuilder from '@axe-core/playwright';
import { expect, Page, test } from '@playwright/test';
import { addToCart, login } from './helpers';

/** WCAG 2.1 A/AA - fail khi có vi phạm mức serious hoặc critical. */
async function audit(page: Page, label: string) {
  const result = await new AxeBuilder({ page }).withTags(['wcag2a', 'wcag2aa', 'wcag21a', 'wcag21aa']).analyze();
  const blocking = result.violations
    .filter((v) => v.impact === 'serious' || v.impact === 'critical')
    .map((v) => `${v.id} (${v.impact}): ${v.help} → ${v.nodes.map((n) => n.target.join(' ')).join(', ')}`);
  test.info().annotations.push({ type: 'axe', description: `${label}: ${result.violations.length} vi phạm (tất cả mức)` });
  expect(blocking, `${label} có vi phạm a11y nghiêm trọng`).toEqual([]);
}

test.describe('Accessibility (axe-core)', () => {
  // axe quét toàn trang khá nặng; màn quầy pha còn tự làm mới mỗi 5 giây
  test.describe.configure({ timeout: 90_000 });

  test('Đăng nhập', async ({ page }) => {
    await page.goto('/login');
    await audit(page, 'login');
  });

  test('Bán hàng (có món trong giỏ) và Hóa đơn', async ({ page }) => {
    await login(page, 'cashier');
    await addToCart(page, 'Bạc xỉu', 'M', 1);
    await audit(page, 'checkout');
    await page.getByRole('button', { name: 'Thanh toán' }).click();
    await expect(page).toHaveURL(/\/receipt\//);
    await expect(page.locator('article')).toBeVisible();
    await audit(page, 'receipt');
  });

  test('Quầy pha', async ({ page }) => {
    await login(page, 'barista');
    await expect(page.getByText(/cập nhật/)).toBeVisible();
    await audit(page, 'bar');
  });

  test('Sản phẩm và hộp thoại Sửa giá', async ({ page }) => {
    await login(page, 'admin');
    await expect(page.getByRole('row', { name: /Latte/ })).toBeVisible();
    await audit(page, 'products');
    await page.getByRole('row', { name: /Latte/ }).getByRole('button', { name: 'Sửa giá' }).click();
    await audit(page, 'edit-price-dialog');
  });
});
