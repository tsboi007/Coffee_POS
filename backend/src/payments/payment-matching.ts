import { PaymentStatus } from '@prisma/client';

/** Counter orders are coded `CP-000123`; banks strip the hyphen, so the QR content is `CP000123`. */
const ORDER_CODE_IN_TEXT = /CP-?(\d{6})(?!\d)/i;

/** Transfer content written into the VietQR for an order (no hyphen, survives every bank). */
export function transferContentFor(orderCode: string): string {
  return orderCode.replace('-', '');
}

/**
 * Finds the order code for a SePay transaction.
 * Prefers SePay's parsed `code` (payment-code rule "CP" + 6 digits), falls back to the raw content.
 */
export function extractOrderCode(code: string | null | undefined, content: string): string | null {
  for (const text of [code ?? '', content]) {
    const m = ORDER_CODE_IN_TEXT.exec(text);
    if (m) return `CP-${m[1]}`;
  }
  return null;
}

/** Status after receiving `paidAmount` in total for an order of `total`. */
export function paymentStatusFor(paidAmount: number, total: number): PaymentStatus {
  if (paidAmount <= 0) return PaymentStatus.UNPAID;
  if (paidAmount === total) return PaymentStatus.PAID;
  return paidAmount < total ? PaymentStatus.UNDERPAID : PaymentStatus.OVERPAID;
}

export interface BankAccount {
  bank: string;
  accountNumber: string;
  accountName: string;
}

/** Receiving account from env; kept out of the (public) repository. */
export function bankAccountFromEnv(env: NodeJS.ProcessEnv = process.env): BankAccount | null {
  const bank = env.SEPAY_BANK?.trim();
  const accountNumber = env.SEPAY_ACCOUNT_NUMBER?.trim();
  if (!bank || !accountNumber) return null;
  return { bank, accountNumber, accountName: env.SEPAY_ACCOUNT_NAME?.trim() ?? '' };
}

/** Dynamic VietQR image (docs.sepay.vn/tao-qr-code-vietqr-dong.html). */
export function vietQrUrl(account: BankAccount, amount: number, content: string): string {
  const params = new URLSearchParams({
    acc: account.accountNumber,
    bank: account.bank,
    amount: String(amount),
    des: content,
    template: 'compact',
  });
  return `https://vietqr.app/img?${params.toString()}`;
}

/** SePay sends `YYYY-MM-DD HH:mm:ss` in Vietnam time (UTC+7). */
export function parseSepayDate(value: string): Date | null {
  if (!/^\d{4}-\d{2}-\d{2} \d{2}:\d{2}:\d{2}$/.test(value)) return null;
  const d = new Date(`${value.replace(' ', 'T')}+07:00`);
  return Number.isNaN(d.getTime()) ? null : d;
}
