import type { OrderSource, OrderStatus, Size } from './types';

/** Phải khớp với backend/src/pricing/pricing.ts. Chỉ dùng để xem trước; tổng thật do server tính. */
export const SIZE_L_SURCHARGE = 6_000;
export const MIN_QTY = 1;
export const MAX_QTY = 50;

export const vnd = (n: number) => `${n.toLocaleString('vi-VN')}đ`;

export const unitPrice = (price: number, size: Size) => price + (size === 'L' ? SIZE_L_SURCHARGE : 0);

export const time = (iso: string) =>
  new Date(iso).toLocaleTimeString('vi-VN', { hour: '2-digit', minute: '2-digit' });

export const dateTime = (iso: string) =>
  new Date(iso).toLocaleString('vi-VN', {
    day: '2-digit',
    month: '2-digit',
    year: 'numeric',
    hour: '2-digit',
    minute: '2-digit',
  });

export const SOURCE_LABEL: Record<OrderSource, string> = {
  COUNTER: 'Quầy',
  GRABFOOD: 'GrabFood',
  SHOPEEFOOD: 'ShopeeFood',
};

export const STATUS_LABEL: Record<OrderStatus, string> = {
  PENDING: 'Chờ pha',
  PREPARING: 'Đang pha',
  READY: 'Đã xong',
  SERVED: 'Đã giao',
};
