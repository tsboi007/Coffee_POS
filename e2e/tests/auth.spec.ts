import { expect, test } from '@playwright/test';
import { appAlert, login } from './helpers';

test.describe('Xác thực & phân quyền trên giao diện', () => {
  test('chưa đăng nhập vào /checkout → chuyển về /login', async ({ page }) => {
    await page.goto('/checkout');
    await expect(page).toHaveURL(/\/login$/);
  });

  test('sai mật khẩu → báo lỗi, ở lại màn đăng nhập', async ({ page }) => {
    await page.goto('/login');
    await page.getByLabel('Tên đăng nhập').fill('thungan1');
    await page.getByLabel('Mật khẩu').fill('sai-mat-khau');
    await page.getByRole('button', { name: 'Đăng nhập' }).click();
    await expect(appAlert(page)).toContainText('Sai tên đăng nhập hoặc mật khẩu');
    await expect(page).toHaveURL(/\/login$/);
  });

  test('thu ngân không thấy menu Sản phẩm và không vào được /products', async ({ page }) => {
    await login(page, 'cashier');
    const nav = page.getByRole('navigation', { name: 'Điều hướng chính' });
    await expect(nav.getByRole('link', { name: 'Bán hàng' })).toBeVisible();
    await expect(nav.getByRole('link', { name: 'Sản phẩm' })).toHaveCount(0);
    await page.goto('/products');
    await expect(page.getByText('Bạn không có quyền xem màn này.')).toBeVisible();
  });

  test('pha chế chỉ thấy Quầy pha; đăng xuất xóa phiên', async ({ page }) => {
    await login(page, 'barista');
    const nav = page.getByRole('navigation', { name: 'Điều hướng chính' });
    await expect(nav.getByRole('link')).toHaveText(['Quầy pha']);
    await page.getByRole('button', { name: 'Đăng xuất' }).click();
    await expect(page).toHaveURL(/\/login$/);
    await page.goto('/bar');
    await expect(page).toHaveURL(/\/login$/);
  });

  test('token hỏng trong trình duyệt → bị đưa về /login', async ({ page }) => {
    await page.goto('/login');
    await page.evaluate(() =>
      localStorage.setItem(
        'coffeepos.session',
        JSON.stringify({ accessToken: 'hong', user: { sub: 1, username: 'x', fullName: 'X', role: 'CASHIER', counter: null } }),
      ),
    );
    await page.goto('/checkout');
    await expect(page).toHaveURL(/\/login$/);
  });
});
