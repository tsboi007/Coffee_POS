import { render, screen, within } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import { beforeEach, describe, expect, it, vi } from 'vitest';
import { saveSession } from '@/lib/session';
import type { Product } from '@/lib/types';
import { mockFetch, routerMock } from '@/test-utils';
import CheckoutPage from './page';

vi.mock('next/navigation', () => ({ useRouter: () => routerMock }));

const products: Product[] = [
  { id: 1, name: 'Latte', category: 'Cà phê', price: 45_000, hasSizeL: true, active: true },
  { id: 2, name: 'Cà phê sữa đá', category: 'Cà phê', price: 29_000, hasSizeL: true, active: true },
  { id: 4, name: 'Croissant', category: 'Bánh', price: 30_000, hasSizeL: false, active: true },
];

function setup(extra: Record<string, [number, unknown]> = {}) {
  saveSession({ accessToken: 't', user: { sub: 2, username: 'thungan1', fullName: 'Lan', role: 'CASHIER', counter: 'Quầy 1' } });
  const fetch = mockFetch({ 'GET /api/products': [200, products], ...extra });
  render(<CheckoutPage />);
  return fetch;
}

const cart = () => screen.getByRole('complementary', { name: 'Đơn hiện tại' });

async function addItem(name: string, size: 'S' | 'M' | 'L', qty?: number) {
  await userEvent.click(await screen.findByRole('button', { name: new RegExp(`^${name}`) }));
  await userEvent.click(screen.getByRole('button', { name: size === 'L' ? /^L \+/ : new RegExp(`^${size}$`) }));
  if (qty !== undefined) {
    const input = screen.getByLabelText(/Số lượng/);
    await userEvent.clear(input);
    await userEvent.type(input, String(qty));
  }
  await userEvent.click(screen.getByRole('button', { name: 'Thêm vào đơn' }));
}

describe('Màn bán hàng', () => {
  beforeEach(() => vi.clearAllMocks());

  it('hiển thị danh mục và lọc món', async () => {
    setup();
    await userEvent.click(await screen.findByRole('button', { name: 'Bánh' }));
    expect(screen.getByRole('button', { name: /^Croissant/ })).toBeInTheDocument();
    expect(screen.queryByRole('button', { name: /^Latte/ })).not.toBeInTheDocument();
  });

  it('tìm món theo tên', async () => {
    setup();
    await userEvent.type(await screen.findByLabelText('Tìm món'), 'sữa');
    expect(screen.getByRole('button', { name: /^Cà phê sữa đá/ })).toBeInTheDocument();
    expect(screen.queryByRole('button', { name: /^Latte/ })).not.toBeInTheDocument();
  });

  it('Δ size L hiển thị đơn giá +6.000đ', async () => {
    setup();
    await userEvent.click(await screen.findByRole('button', { name: /^Latte/ }));
    await userEvent.click(screen.getByRole('button', { name: /^L \+/ }));
    expect(screen.getByText('51.000đ')).toBeInTheDocument();
  });

  it('món không có size L thì nút L bị khóa', async () => {
    setup();
    await userEvent.click(await screen.findByRole('button', { name: /^Croissant/ }));
    expect(screen.getByRole('button', { name: /^L \+/ })).toBeDisabled();
  });

  it('tính tổng tạm trên giỏ: 2 CFSĐ M + 1 Latte L = 109.000đ', async () => {
    setup();
    await addItem('Cà phê sữa đá', 'M', 2);
    await addItem('Latte', 'L');
    expect(within(cart()).getByText('109.000đ')).toBeInTheDocument();
    expect(within(cart()).getByText('2 món · 3 ly')).toBeInTheDocument();
  });

  it('thêm cùng món + size thì gộp dòng; tăng/giảm/xóa dòng', async () => {
    setup();
    await addItem('Latte', 'M');
    await addItem('Latte', 'M');
    expect(within(cart()).getByText('1 món · 2 ly')).toBeInTheDocument();
    await userEvent.click(within(cart()).getByRole('button', { name: 'Tăng Latte' }));
    expect(within(cart()).getByText('1 món · 3 ly')).toBeInTheDocument();
    await userEvent.click(within(cart()).getByRole('button', { name: 'Giảm Latte' }));
    await userEvent.click(within(cart()).getByRole('button', { name: 'Xóa Latte' }));
    expect(within(cart()).getByText(/Chưa có món nào/)).toBeInTheDocument();
  });

  it.each([0, 51])('B2 phía giao diện: qty = %p → báo lỗi và khóa nút Thêm', async (qty) => {
    setup();
    await userEvent.click(await screen.findByRole('button', { name: /^Latte/ }));
    const input = screen.getByLabelText(/Số lượng/);
    await userEvent.clear(input);
    await userEvent.type(input, String(qty));
    expect(screen.getByRole('alert')).toHaveTextContent('từ 1 đến 50');
    expect(screen.getByRole('button', { name: 'Thêm vào đơn' })).toBeDisabled();
  });

  it('không cho gộp vượt 50 ly một món', async () => {
    setup();
    await addItem('Latte', 'M', 30);
    await addItem('Latte', 'M', 30);
    expect(screen.getByRole('alert')).toHaveTextContent('tối đa 50 ly');
  });

  it('đơn rỗng thì không bấm được Thanh toán', async () => {
    setup();
    await screen.findByRole('button', { name: /^Latte/ });
    expect(screen.getByRole('button', { name: 'Thanh toán' })).toBeDisabled();
  });

  it('B3: Thanh toán chỉ gửi productId/size/qty (không gửi giá), rồi chuyển sang hóa đơn', async () => {
    const fetch = setup({ 'POST /api/orders': [201, { code: 'CP-000042' }] });
    await addItem('Latte', 'L');
    await userEvent.click(screen.getByRole('button', { name: 'Thanh toán' }));

    const body = JSON.parse(fetch.mock.calls.find(([, i]) => i?.method === 'POST')![1]!.body as string);
    expect(body).toEqual({ items: [{ productId: 1, size: 'L', qty: 1 }] });
    expect(JSON.stringify(body)).not.toMatch(/price|total|unit/);
    expect(routerMock.push).toHaveBeenCalledWith('/receipt/CP-000042');
  });

  it('server từ chối đơn → hiện lỗi, giữ nguyên giỏ', async () => {
    setup({ 'POST /api/orders': [400, { message: ['Số lượng mỗi món phải từ 1 đến 50 ly'] }] });
    await addItem('Latte', 'M');
    await userEvent.click(screen.getByRole('button', { name: 'Thanh toán' }));
    expect(await within(cart()).findByRole('alert')).toHaveTextContent('từ 1 đến 50');
    expect(within(cart()).getByText('1 món · 1 ly')).toBeInTheDocument();
  });

  it('Hủy đơn xóa toàn bộ giỏ', async () => {
    setup();
    await addItem('Latte', 'M');
    await userEvent.click(screen.getByRole('button', { name: 'Hủy đơn' }));
    expect(within(cart()).getByText(/Chưa có món nào/)).toBeInTheDocument();
  });
});
