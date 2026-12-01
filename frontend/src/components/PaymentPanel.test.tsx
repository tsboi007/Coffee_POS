import { act, render, screen } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import { useState } from 'react';
import { afterEach, describe, expect, it, vi } from 'vitest';
import type { Order, PaymentQr, Role } from '@/lib/types';
import { mockFetch } from '@/test-utils';
import { PAYMENT_POLL_MS, PaymentPanel } from './PaymentPanel';

const baseOrder: Order = {
  id: 1,
  code: 'CP-000001',
  source: 'COUNTER',
  status: 'PENDING',
  total: 45_000,
  counter: 'Quầy 1',
  createdAt: '2026-11-30T03:00:00.000Z',
  items: [],
  cashier: { fullName: 'Lan' },
  paymentStatus: 'UNPAID',
  paymentMethod: null,
  paidAmount: 0,
  paidAt: null,
};

const qr = (amount: number): PaymentQr => ({
  orderCode: 'CP-000001',
  amount,
  content: 'CP000001',
  bank: 'Vietcombank',
  accountNumber: '0000000000',
  accountName: 'COFFEEPOS',
  qrUrl: `https://vietqr.app/img?acc=0000000000&bank=Vietcombank&amount=${amount}&des=CP000001`,
});

/** Holds the order in state like the receipt page does. */
function Harness({ initial, role = 'CASHIER' }: { initial: Order; role?: Role }) {
  const [order, setOrder] = useState(initial);
  return <PaymentPanel order={order} role={role} onOrderChange={setOrder} />;
}

const status = () => screen.getByTestId('payment-status');

describe('PaymentPanel', () => {
  afterEach(() => vi.useRealTimers());

  it('chưa thanh toán: hiện QR, thông tin chuyển khoản và nút thu tiền mặt', async () => {
    mockFetch({ 'GET /api/payments/qr/CP-000001': [200, qr(45_000)] });
    render(<Harness initial={baseOrder} />);

    const img = await screen.findByRole('img', { name: /Mã QR chuyển khoản 45\.000đ cho đơn CP-000001/ });
    expect(img).toHaveAttribute('src', expect.stringContaining('vietqr.app'));
    expect(status()).toHaveTextContent('Chờ thanh toán');
    expect(screen.getByText('Vietcombank')).toBeInTheDocument();
    expect(screen.getByText('CP000001')).toBeInTheDocument();
    expect(screen.getByText('COFFEEPOS')).toBeInTheDocument();
    expect(screen.getByText(/Đang chờ khách chuyển khoản/)).toBeInTheDocument();
    expect(screen.getByRole('button', { name: 'Đã thu tiền mặt' })).toBeEnabled();
  });

  it('webhook báo đã nhận tiền → tự chuyển sang Đã thanh toán (không cần tải lại)', async () => {
    vi.useFakeTimers({ shouldAdvanceTime: true });
    const fetch = mockFetch({
      'GET /api/payments/qr/CP-000001': [200, qr(45_000)],
      'GET /api/orders/CP-000001': [200, { ...baseOrder, paymentStatus: 'PAID', paymentMethod: 'BANK_TRANSFER', paidAmount: 45_000 }],
    });
    render(<Harness initial={baseOrder} />);
    await screen.findByRole('img', { name: /Mã QR/ });

    await act(() => vi.advanceTimersByTimeAsync(PAYMENT_POLL_MS));

    expect(await screen.findByText(/Đã nhận 45\.000đ · Chuyển khoản/)).toBeInTheDocument();
    expect(status()).toHaveTextContent('Đã thanh toán');
    expect(screen.queryByRole('img', { name: /Mã QR/ })).not.toBeInTheDocument();
    expect(screen.queryByRole('button', { name: 'Đã thu tiền mặt' })).not.toBeInTheDocument();

    // Stops polling once paid
    const calls = fetch.mock.calls.length;
    await act(() => vi.advanceTimersByTimeAsync(PAYMENT_POLL_MS * 3));
    expect(fetch.mock.calls.length).toBe(calls);
  });

  it('lỗi mạng khi kiểm tra trạng thái → bỏ qua, thử lại lần sau', async () => {
    vi.useFakeTimers({ shouldAdvanceTime: true });
    mockFetch({
      'GET /api/payments/qr/CP-000001': [200, qr(45_000)],
      'GET /api/orders/CP-000001': [500, { message: 'lỗi' }],
    });
    render(<Harness initial={baseOrder} />);
    await screen.findByRole('img', { name: /Mã QR/ });
    await act(() => vi.advanceTimersByTimeAsync(PAYMENT_POLL_MS));
    expect(status()).toHaveTextContent('Chờ thanh toán');
    expect(screen.queryByRole('alert')).not.toBeInTheDocument();
  });

  it('thu ngân bấm Đã thu tiền mặt → Đã thanh toán (tiền mặt)', async () => {
    const fetch = mockFetch({
      'GET /api/payments/qr/CP-000001': [200, qr(45_000)],
      'PATCH /api/orders/1/payment': [200, { ...baseOrder, cashier: undefined, paymentStatus: 'PAID', paymentMethod: 'CASH', paidAmount: 45_000 }],
    });
    render(<Harness initial={baseOrder} />);
    await userEvent.click(screen.getByRole('button', { name: 'Đã thu tiền mặt' }));

    expect(await screen.findByText(/Đã nhận 45\.000đ · Tiền mặt/)).toBeInTheDocument();
    const patch = fetch.mock.calls.find(([, init]) => init?.method === 'PATCH');
    expect(patch?.[1]?.body).toBe('{"action":"CASH"}');
  });

  it('thu tiền mặt thất bại → hiện thông báo lỗi của server', async () => {
    mockFetch({
      'GET /api/payments/qr/CP-000001': [200, qr(45_000)],
      'PATCH /api/orders/1/payment': [400, { message: 'Đơn này đã có thanh toán' }],
    });
    render(<Harness initial={baseOrder} />);
    await userEvent.click(screen.getByRole('button', { name: 'Đã thu tiền mặt' }));
    expect(await screen.findByRole('alert')).toHaveTextContent('Đơn này đã có thanh toán');
  });

  it('chưa cấu hình tài khoản nhận tiền → báo lỗi thay cho QR', async () => {
    mockFetch({ 'GET /api/payments/qr/CP-000001': [503, { message: 'Chưa cấu hình tài khoản nhận chuyển khoản' }] });
    render(<Harness initial={baseOrder} />);
    expect(await screen.findByRole('alert')).toHaveTextContent('Chưa cấu hình tài khoản nhận chuyển khoản');
  });

  it('chuyển thiếu: cảnh báo số còn thiếu, QR cho phần còn lại, không có nút tiền mặt', async () => {
    mockFetch({ 'GET /api/payments/qr/CP-000001': [200, qr(5_000)] });
    render(<Harness initial={{ ...baseOrder, paymentStatus: 'UNDERPAID', paymentMethod: 'BANK_TRANSFER', paidAmount: 40_000 }} />);

    expect(status()).toHaveTextContent('Chuyển khoản thiếu');
    expect(screen.getByRole('alert')).toHaveTextContent('Khách còn thiếu 5.000đ');
    expect(await screen.findByRole('img', { name: /Mã QR chuyển khoản 5\.000đ/ })).toBeInTheDocument();
    expect(screen.queryByRole('button', { name: 'Đã thu tiền mặt' })).not.toBeInTheDocument();
    // Cashier cannot resolve
    expect(screen.queryByRole('button', { name: /xử lý xong/ })).not.toBeInTheDocument();
  });

  it('chuyển dư: chủ quán bấm Đã xử lý xong → Đã thanh toán', async () => {
    const fetch = mockFetch({
      'PATCH /api/orders/1/payment': [200, { ...baseOrder, paymentStatus: 'PAID', paymentMethod: 'BANK_TRANSFER', paidAmount: 50_000 }],
    });
    render(<Harness role="ADMIN" initial={{ ...baseOrder, paymentStatus: 'OVERPAID', paymentMethod: 'BANK_TRANSFER', paidAmount: 50_000 }} />);

    expect(screen.getByRole('alert')).toHaveTextContent('Khách chuyển dư 5.000đ');
    expect(screen.queryByRole('img', { name: /Mã QR/ })).not.toBeInTheDocument();
    await userEvent.click(screen.getByRole('button', { name: 'Đã xử lý xong khoản lệch' }));

    expect(await screen.findByText(/Đã nhận 50\.000đ/)).toBeInTheDocument();
    expect(fetch.mock.calls.find(([, i]) => i?.method === 'PATCH')?.[1]?.body).toBe('{"action":"RESOLVE"}');
  });

  it('đơn đã thanh toán: không tải QR, không kiểm tra lại', async () => {
    vi.useFakeTimers({ shouldAdvanceTime: true });
    const fetch = mockFetch({});
    render(<Harness initial={{ ...baseOrder, paymentStatus: 'PAID', paymentMethod: 'CASH', paidAmount: 45_000 }} />);
    expect(screen.getByText(/Đã nhận 45\.000đ · Tiền mặt/)).toBeInTheDocument();
    await act(() => vi.advanceTimersByTimeAsync(PAYMENT_POLL_MS * 2));
    expect(fetch).not.toHaveBeenCalled();
  });
});
