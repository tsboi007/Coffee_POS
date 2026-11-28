import { expect, Page } from '@playwright/test';

/** Tài khoản seed của hệ thống E2E (backend/src/database/seed.ts). */
export const USERS = {
  admin: { username: 'admin', password: 'admin123', home: '/products' },
  cashier: { username: 'thungan1', password: 'thungan123', home: '/checkout' },
  barista: { username: 'phache', password: 'phache123', home: '/bar' },
} as const;

export async function login(page: Page, who: keyof typeof USERS) {
  const u = USERS[who];
  await page.goto('/login');
  await page.getByLabel('Tên đăng nhập').fill(u.username);
  await page.getByLabel('Mật khẩu').fill(u.password);
  await page.getByRole('button', { name: 'Đăng nhập' }).click();
  await expect(page).toHaveURL(new RegExp(`${u.home}$`));
}

/** Thông báo lỗi của ứng dụng (bỏ qua route announcer rỗng mà Next.js tự chèn với role="alert"). */
export const appAlert = (page: Page) => page.locator('[role="alert"]:not(#__next-route-announcer__)');

/** Chọn món, size, số lượng rồi thêm vào giỏ trên màn Bán hàng. */
export async function addToCart(page: Page, product: string, size: 'S' | 'M' | 'L', qty = 1) {
  await page.getByRole('button', { name: new RegExp(`^${product}`) }).click();
  await page.getByRole('button', { name: size === 'L' ? /^L \+/ : new RegExp(`^${size}$`) }).click();
  await page.getByLabel(/Số lượng/).fill(String(qty));
  await page.getByRole('button', { name: 'Thêm vào đơn' }).click();
}
