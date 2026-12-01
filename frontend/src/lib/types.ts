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

export type PaymentStatus = 'UNPAID' | 'PAID' | 'UNDERPAID' | 'OVERPAID';
export type PaymentMethod = 'CASH' | 'BANK_TRANSFER';
export type SepayMatchResult = 'MATCHED' | 'NO_ORDER' | 'OUTGOING';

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
  paymentStatus: PaymentStatus;
  paymentMethod: PaymentMethod | null;
  paidAmount: number;
  paidAt: string | null;
}

/** GET /payments/qr/:code - VietQR for the amount still owed. */
export interface PaymentQr {
  orderCode: string;
  amount: number;
  content: string;
  bank: string;
  accountNumber: string;
  accountName: string;
  qrUrl: string | null;
}

export interface SepayTransaction {
  id: number;
  gateway: string;
  transactionDate: string;
  accountNumber: string;
  code: string | null;
  content: string;
  transferType: 'in' | 'out';
  transferAmount: number;
  referenceCode: string;
  matchResult: SepayMatchResult;
  receivedAt: string;
  order: { code: string; total: number; paidAmount: number; paymentStatus: PaymentStatus } | null;
}
