import { expect, test } from '@playwright/test';
import { addToCart, login } from './helpers';

test.describe('Quản lý sản phẩm UC09 · UC10 và câu hỏi Q1', () => {
  test('admin sửa giá → bảng cập nhật → đơn mới của thu ngân dùng giá mới', async ({ browser }) => {
    const admin = await browser.newPage();
    await login(admin, 'admin');

    const row = admin.getByRole('row', { name: /Americano/ });
    await row.getByRole('button', { name: 'Sửa giá' }).click();
    const dialog = admin.getByRole('dialog', { name: 'Sửa giá — Americano' });
    await dialog.getByLabel(/Giá mới/).fill('36000');
    await expect(dialog).toContainText('42.000đ'); // xem trước size L
    await dialog.getByRole('button', { name: 'Lưu giá' }).click();
    await expect(dialog).toBeHidden();
    await expect(row).toContainText('36.000đ');
    await expect(row).toContainText('42.000đ');

    const cashier = await browser.newPage();
    await login(cashier, 'cashier');
    await addToCart(cashier, 'Americano', 'L', 1);
    await cashier.getByRole('button', { name: 'Thanh toán' }).click();
    await expect(cashier.locator('article')).toContainText('42.000đ');
  });

  test('admin thêm món mới; thu ngân thấy món trên màn bán hàng', async ({ browser }) => {
    const admin = await browser.newPage();
    await login(admin, 'admin');
    await admin.getByRole('button', { name: '+ Thêm món' }).click();
    const dialog = admin.getByRole('dialog', { name: 'Thêm món mới' });

    await dialog.getByRole('button', { name: 'Thêm món' }).click();
    await expect(dialog.getByRole('alert')).toContainText('Tên món không được để trống');

    await dialog.getByLabel('Tên món *').fill('Trà vải E2E');
    await dialog.getByLabel('Danh mục *').fill('Trà');
    await dialog.getByLabel('Giá S / M *').fill('39000');
    await dialog.getByRole('button', { name: 'Thêm món' }).click();
    await expect(admin.getByRole('row', { name: /Trà vải E2E/ })).toContainText('45.000đ');

    const cashier = await browser.newPage();
    await login(cashier, 'cashier');
    await expect(cashier.getByRole('button', { name: /^Trà vải E2E/ })).toBeVisible();
  });

  test('ẩn món → món biến khỏi màn bán hàng', async ({ browser }) => {
    const admin = await browser.newPage();
    await login(admin, 'admin');
    const row = admin.getByRole('row', { name: /Matcha đá xay/ });
    await row.getByRole('button', { name: 'Ẩn món' }).click();
    await expect(row).toContainText('Ngừng bán');

    const cashier = await browser.newPage();
    await login(cashier, 'cashier');
    await expect(cashier.getByRole('button', { name: /^Bạc xỉu/ })).toBeVisible();
    await expect(cashier.getByRole('button', { name: /^Matcha đá xay/ })).toHaveCount(0);

    await row.getByRole('button', { name: 'Bán lại' }).click();
    await expect(row).toContainText('Đang bán');
  });
});
