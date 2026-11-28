import { render, screen } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import { describe, expect, it, vi } from 'vitest';
import { Alert, Button, Dialog } from './ui';

describe('Button', () => {
  it('mặc định type="button" để không submit form ngoài ý muốn', () => {
    render(<Button>Lưu</Button>);
    expect(screen.getByRole('button', { name: 'Lưu' })).toHaveAttribute('type', 'button');
  });

  it('gọi onClick, và không gọi khi disabled', async () => {
    const onClick = vi.fn();
    const { rerender } = render(<Button onClick={onClick}>Thanh toán</Button>);
    await userEvent.click(screen.getByRole('button'));
    expect(onClick).toHaveBeenCalledTimes(1);
    rerender(<Button onClick={onClick} disabled>Thanh toán</Button>);
    await userEvent.click(screen.getByRole('button'));
    expect(onClick).toHaveBeenCalledTimes(1);
  });

  it.each(['primary', 'secondary', 'danger', 'ghost'] as const)('render biến thể %s', (variant) => {
    render(<Button variant={variant}>X</Button>);
    expect(screen.getByRole('button').className).toMatch(/rounded-md/);
  });
});

describe('Alert', () => {
  it('lỗi dùng role="alert" để trình đọc màn hình đọc ngay', () => {
    render(<Alert>Sai mật khẩu</Alert>);
    expect(screen.getByRole('alert')).toHaveTextContent('Sai mật khẩu');
  });

  it.each(['ok', 'info'] as const)('tone %s dùng role="status"', (tone) => {
    render(<Alert tone={tone}>Đã lưu</Alert>);
    expect(screen.getByRole('status')).toHaveTextContent('Đã lưu');
  });
});

describe('Dialog', () => {
  it('có role dialog, aria-modal và tiêu đề', () => {
    render(<Dialog title="Sửa giá — Latte" onClose={() => {}}>nội dung</Dialog>);
    const dialog = screen.getByRole('dialog', { name: 'Sửa giá — Latte' });
    expect(dialog).toHaveAttribute('aria-modal', 'true');
  });

  it('đóng bằng nút × và phím Escape', async () => {
    const onClose = vi.fn();
    render(<Dialog title="T" onClose={onClose}><input aria-label="ô" /></Dialog>);
    await userEvent.click(screen.getByRole('button', { name: 'Đóng' }));
    await userEvent.click(screen.getByLabelText('ô'));
    await userEvent.keyboard('{Escape}');
    expect(onClose).toHaveBeenCalledTimes(2);
  });
});
