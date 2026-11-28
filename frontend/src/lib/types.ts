export type Role = 'ADMIN' | 'CASHIER' | 'BARISTA';
export type Size = 'S' | 'M' | 'L';
export type OrderStatus = 'PENDING' | 'PREPARING' | 'READY' | 'SERVED';
export type OrderSource = 'COUNTER' | 'GRABFOOD' | 'SHOPEEFOOD';

export interface SessionUser {
  sub: number;
  username: string;
  fullName: string;
  role: Role;
  counter: string | null;
}

/**
 * Non-secret user info kept in localStorage for the UI only.
 * The JWT lives in an httpOnly cookie set by the API and is never readable from JS.
 */
export interface Session {
  user: SessionUser;
}

export interface Product {
  id: number;
  name: string;
  category: string;
  price: number;
  hasSizeL: boolean;
  active: boolean;
}

export interface OrderItem {
  id: number;
  productId: number;
  productName: string;
  size: Size;
  qty: number;
  unitPrice: number;
  lineTotal: number;
}

export interface Order {
  id: number;
  code: string;
  source: OrderSource;
  status: OrderStatus;
  total: number;
  counter: string | null;
  createdAt: string;
  items: OrderItem[];
  cashier?: { fullName: string } | null;
}
