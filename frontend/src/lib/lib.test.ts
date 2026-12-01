import { describe, expect, it, vi } from 'vitest';
import { mockFetch } from '@/test-utils';
import { api, ApiError } from './api';
import {
  dateTime,
  MATCH_RESULT_LABEL,
  MAX_QTY,
  MIN_QTY,
  PAYMENT_METHOD_LABEL,
  PAYMENT_STATUS_LABEL,
  SIZE_L_SURCHARGE,
  SOURCE_LABEL,
  STATUS_LABEL,
  time,
  unitPrice,
  vnd,
} from './format';
import { needsReview } from './payments';
import { clearSession, getSession, homeFor, saveSession } from './session';
import type { SepayTransaction, Session } from './types';

const session: Session = {
  user: { sub: 2, username: 'thungan1', fullName: 'Lan', role: 'CASHIER', counter: 'Quầy 1' },
};

describe('format', () => {
  it('định dạng tiền VND có dấu chấm ngăn cách', () => {
    expect(vnd(141_000)).toBe('141.000đ');
    expect(vnd(0)).toBe('0đ');
  });

  it('luật giá phía client khớp backend: size L +6.000đ, 1–50 ly', () => {
    expect(SIZE_L_SURCHARGE).toBe(6_000);
    expect([MIN_QTY, MAX_QTY]).toEqual([1, 50]);
    expect(unitPrice(45_000, 'L')).toBe(51_000);
    expect(unitPrice(45_000, 'S')).toBe(45_000);
  });

  it('định dạng giờ và ngày giờ theo kiểu Việt Nam', () => {
    const iso = new Date(2026, 10, 19, 7, 42).toISOString();
    expect(time(iso)).toBe('07:42');
    expect(dateTime(iso)).toMatch(/07:42/);
    expect(dateTime(iso)).toMatch(/19\/11\/2026/);
  });

  it('có nhãn tiếng Việt cho mọi nguồn đơn và trạng thái', () => {
    expect(Object.keys(SOURCE_LABEL)).toEqual(['COUNTER', 'GRABFOOD', 'SHOPEEFOOD']);
    expect(STATUS_LABEL.PENDING).toBe('Chờ pha');
  });
});

describe('session', () => {
  it('lưu, đọc, xóa phiên đăng nhập', () => {
    expect(getSession()).toBeNull();
    saveSession(session);
    expect(getSession()).toEqual(session);
    clearSession();
    expect(getSession()).toBeNull();
  });

  it('xoá JWT do bản cũ lưu trong localStorage (token giờ nằm trong cookie httpOnly)', () => {
    window.localStorage.setItem('coffeepos.session', JSON.stringify({ ...session, accessToken: 'old-jwt' }));
    expect(getSession()).toEqual(session);
    expect(window.localStorage.getItem('coffeepos.session')).not.toContain('old-jwt');
  });

  it('dữ liệu hỏng trong localStorage → coi như chưa đăng nhập', () => {
    window.localStorage.setItem('coffeepos.session', '{hỏng');
    expect(getSession()).toBeNull();
  });

  it('chuyển màn mặc định theo vai', () => {
    expect(homeFor('CASHIER')).toBe('/checkout');
    expect(homeFor('BARISTA')).toBe('/bar');
    expect(homeFor('ADMIN')).toBe('/products');
  });
});

describe('api client', () => {
  it('gửi JSON body kèm cookie cùng origin, không tự gắn Bearer token', async () => {
    saveSession(session);
    const fetch = mockFetch({ 'POST /api/orders': [201, { code: 'CP-000001' }] });
    await expect(api('/orders', { method: 'POST', body: { a: 1 } })).resolves.toEqual({ code: 'CP-000001' });
    const [, init] = fetch.mock.calls[0];
    expect(init?.credentials).toBe('same-origin');
    expect((init?.headers as Record<string, string>).Authorization).toBeUndefined();
    expect(init?.body).toBe('{"a":1}');
  });

  it('204 không có body → trả null', async () => {
    mockFetch({ 'POST /api/auth/logout': [204, null] });
    await expect(api('/auth/logout', { method: 'POST' })).resolves.toBeNull();
  });

  it('401 → xóa phiên và chuyển về /login', async () => {
    saveSession(session);
    const location = { href: '/checkout' };
    vi.stubGlobal('location', location);
    mockFetch({ 'GET /api/orders': [401, { message: 'Bạn cần đăng nhập' }] });
    await expect(api('/orders')).rejects.toBeInstanceOf(ApiError);
    expect(getSession()).toBeNull();
    expect(location.href).toBe('/login');
  });

  it('401 với noRedirect → ném lỗi kèm thông báo server, không chuyển trang', async () => {
    mockFetch({ 'POST /api/auth/login': [401, { message: 'Sai tên đăng nhập hoặc mật khẩu' }] });
    await expect(api('/auth/login', { method: 'POST', body: {}, noRedirect: true })).rejects.toThrow(
      'Sai tên đăng nhập hoặc mật khẩu',
    );
  });

  it('gộp mảng thông báo lỗi validate của NestJS', async () => {
    mockFetch({ 'POST /api/orders': [400, { message: ['Lỗi A', 'Lỗi B'] }] });
    await expect(api('/orders', { method: 'POST', body: {} })).rejects.toMatchObject({ message: 'Lỗi A. Lỗi B', status: 400 });
  });

  it('body lỗi không phải JSON → thông báo theo mã HTTP', async () => {
    vi.stubGlobal('fetch', vi.fn(async () => new Response('Bad gateway', { status: 502 })));
    await expect(api('/x')).rejects.toThrow('Lỗi 502');
  });
});

describe('payments', () => {
  const tx = (over: Partial<SepayTransaction>): SepayTransaction => ({
    id: 1,
    gateway: 'Vietcombank',
    transactionDate: '2026-11-30T03:00:00.000Z',
    accountNumber: '0000000000',
    code: null,
    content: 'x',
    transferType: 'in',
    transferAmount: 45_000,
    referenceCode: '',
    matchResult: 'MATCHED',
    receivedAt: '2026-11-30T03:00:00.000Z',
    order: { code: 'CP-000001', total: 45_000, paidAmount: 45_000, paymentStatus: 'PAID' },
    ...over,
  });

  it('cần kiểm tra: tiền vào không khớp đơn, hoặc đơn bị thiếu/dư', () => {
    expect(needsReview(tx({}))).toBe(false);
    expect(needsReview(tx({ matchResult: 'NO_ORDER', order: null }))).toBe(true);
    expect(needsReview(tx({ order: { code: 'CP-000001', total: 45_000, paidAmount: 40_000, paymentStatus: 'UNDERPAID' } }))).toBe(true);
    expect(needsReview(tx({ order: { code: 'CP-000001', total: 45_000, paidAmount: 50_000, paymentStatus: 'OVERPAID' } }))).toBe(true);
    expect(needsReview(tx({ transferType: 'out', matchResult: 'OUTGOING', order: null }))).toBe(false);
  });

  it('có nhãn tiếng Việt cho trạng thái thanh toán', () => {
    expect(PAYMENT_STATUS_LABEL.UNDERPAID).toBe('Chuyển khoản thiếu');
    expect(PAYMENT_METHOD_LABEL.BANK_TRANSFER).toBe('Chuyển khoản');
    expect(MATCH_RESULT_LABEL.NO_ORDER).toBe('Không khớp đơn');
  });
});
