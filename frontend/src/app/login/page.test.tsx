import { render, screen } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import { beforeEach, describe, expect, it, vi } from 'vitest';
import { getSession } from '@/lib/session';
import { mockFetch, routerMock } from '@/test-utils';
import LoginPage from './page';

vi.mock('next/navigation', () => ({ useRouter: () => routerMock }));

async function fillAndSubmit(username = 'thungan1', password = 'thungan123') {
  await userEvent.type(screen.getByLabelText('Tên đăng nhập'), username);
  await userEvent.type(screen.getByLabelText('Mật khẩu'), password);
  await userEvent.click(screen.getByRole('button', { name: 'Đăng nhập' }));
}

describe('Màn đăng nhập', () => {
  beforeEach(() => vi.clearAllMocks());

  it('ô nhập có nhãn và là bắt buộc', () => {
    render(<LoginPage />);
    expect(screen.getByLabelText('Tên đăng nhập')).toBeRequired();
    expect(screen.getByLabelText('Mật khẩu')).toHaveAttribute('type', 'password');
  });

  it('đăng nhập đúng → lưu phiên, chuyển màn theo vai', async () => {
    const user = { sub: 4, username: 'phache', fullName: 'Minh', role: 'BARISTA', counter: null };
    const fetch = mockFetch({ 'POST /api/auth/login': [200, { accessToken: 'tok', user }] });
    render(<LoginPage />);
    await fillAndSubmit('phache', 'phache123');

    expect(JSON.parse(fetch.mock.calls[0][1]?.body as string)).toEqual({ username: 'phache', password: 'phache123' });
    expect(getSession()?.user.role).toBe('BARISTA');
    // The JWT stays in the httpOnly cookie; it must never reach localStorage.
    expect(window.localStorage.getItem('coffeepos.session')).not.toContain('tok');
    expect(routerMock.replace).toHaveBeenCalledWith('/bar');
  });

  it('sai thông tin → hiện lỗi, không lưu phiên, không chuyển trang', async () => {
    mockFetch({ 'POST /api/auth/login': [401, { message: 'Sai tên đăng nhập hoặc mật khẩu' }] });
    render(<LoginPage />);
    await fillAndSubmit('thungan1', 'sai');

    expect(await screen.findByRole('alert')).toHaveTextContent('Sai tên đăng nhập hoặc mật khẩu');
    expect(getSession()).toBeNull();
    expect(routerMock.replace).not.toHaveBeenCalled();
    expect(screen.getByRole('button', { name: 'Đăng nhập' })).toBeEnabled();
  });
});
