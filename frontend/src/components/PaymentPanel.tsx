'use client';

import { useCallback, useEffect, useState } from 'react';
import { Alert, Button } from '@/components/ui';
import { api, ApiError } from '@/lib/api';
import { PAYMENT_METHOD_LABEL, PAYMENT_STATUS_LABEL, vnd } from '@/lib/format';
import type { Order, PaymentQr, Role } from '@/lib/types';

/** How often the receipt checks whether SePay has reported the transfer. */
export const PAYMENT_POLL_MS = 3_000;

const AWAITING = new Set<Order['paymentStatus']>(['UNPAID', 'UNDERPAID']);

/**
 * Payment step on the receipt: VietQR for the amount still owed, live status from the
 * SePay webhook (polling), "cash collected" for cashiers and "resolved" for under/over-payments.
 */
export function PaymentPanel({
  order,
  role,
  onOrderChange,
}: {
  order: Order;
  role: Role | null;
  onOrderChange: (o: Order) => void;
}) {
  const [qr, setQr] = useState<PaymentQr | null>(null);
  const [qrError, setQrError] = useState('');
  const [actionError, setActionError] = useState('');
  const [busy, setBusy] = useState(false);

  const awaiting = AWAITING.has(order.paymentStatus);
  const owed = Math.max(order.total - order.paidAmount, 0);

  // (Re)load the QR whenever the amount still owed changes.
  useEffect(() => {
    if (!awaiting) return;
    let cancelled = false;
    setQrError('');
    api<PaymentQr>(`/payments/qr/${encodeURIComponent(order.code)}`)
      .then((q) => !cancelled && setQr(q))
      .catch((e: unknown) => !cancelled && setQrError(e instanceof Error ? e.message : 'Không tạo được mã QR'));
    return () => {
      cancelled = true;
    };
  }, [awaiting, order.code, owed]);

  // Poll the order until the transfer is reported.
  useEffect(() => {
    if (!awaiting) return;
    const timer = window.setInterval(() => {
      if (document.hidden) return;
      api<Order>(`/orders/${encodeURIComponent(order.code)}`)
        .then((o) => {
          if (o.paymentStatus !== order.paymentStatus || o.paidAmount !== order.paidAmount) onOrderChange(o);
        })
        .catch(() => undefined); // transient errors: try again on the next tick
    }, PAYMENT_POLL_MS);
    return () => window.clearInterval(timer);
  }, [awaiting, order.code, order.paymentStatus, order.paidAmount, onOrderChange]);

  const updatePayment = useCallback(
    async (action: 'CASH' | 'RESOLVE') => {
      setBusy(true);
      setActionError('');
      try {
        const updated = await api<Order>(`/orders/${order.id}/payment`, { method: 'PATCH', body: { action } });
        // PATCH returns the order without cashier; keep what the receipt already shows.
        onOrderChange({ ...order, ...updated, cashier: order.cashier });
      } catch (e) {
        setActionError(e instanceof ApiError ? e.message : 'Không cập nhật được thanh toán');
      } finally {
        setBusy(false);
      }
    },
    [order, onOrderChange],
  );

  const mismatch = order.paymentStatus === 'UNDERPAID' || order.paymentStatus === 'OVERPAID';

  return (
    <section aria-labelledby="payment-heading" className="w-full max-w-[320px] space-y-3 rounded-lg border border-line bg-surface p-4">
      <div className="flex items-center justify-between gap-2">
        <h2 id="payment-heading" className="text-base font-bold">Thanh toán</h2>
        <span
          data-testid="payment-status"
          className={`rounded-full px-2.5 py-0.5 text-xs font-semibold ${
            order.paymentStatus === 'PAID'
              ? 'bg-ok-soft text-ok'
              : mismatch
                ? 'bg-warn-soft text-warn'
                : 'bg-bg text-muted'
          }`}
        >
          {PAYMENT_STATUS_LABEL[order.paymentStatus]}
        </span>
      </div>

      <div aria-live="polite" className="space-y-3">
        {order.paymentStatus === 'PAID' && (
          <Alert tone="ok">
            Đã nhận {vnd(order.paidAmount)}
            {order.paymentMethod && ` · ${PAYMENT_METHOD_LABEL[order.paymentMethod]}`}
          </Alert>
        )}

        {mismatch && (
          <div role="alert" className="rounded-md border border-warn/40 bg-warn-soft px-3 py-2 text-sm text-warn">
            Đã nhận {vnd(order.paidAmount)} / {vnd(order.total)}.{' '}
            {order.paymentStatus === 'UNDERPAID'
              ? `Khách còn thiếu ${vnd(owed)}.`
              : `Khách chuyển dư ${vnd(order.paidAmount - order.total)}.`}{' '}
            Báo chủ quán kiểm tra.
          </div>
        )}
      </div>

      {awaiting && (
        <div className="space-y-2">
          {qrError ? (
            <Alert>{qrError}</Alert>
          ) : qr?.qrUrl ? (
            <figure className="space-y-2 text-center">
              {/* External VietQR image; next/image would need a remote loader for a one-off PNG. */}
              {/* eslint-disable-next-line @next/next/no-img-element */}
              <img
                src={qr.qrUrl}
                alt={`Mã QR chuyển khoản ${vnd(qr.amount)} cho đơn ${qr.orderCode}`}
                width={260}
                height={260}
                className="mx-auto h-auto w-full max-w-[260px]"
              />
              <figcaption className="text-xs text-muted">Quét bằng app ngân hàng bất kỳ</figcaption>
            </figure>
          ) : (
            <p className="text-sm text-muted">Đang tạo mã QR…</p>
          )}

          {qr && (
            <dl className="grid grid-cols-[auto_1fr] gap-x-3 gap-y-1 text-sm">
              <dt className="text-muted">Ngân hàng</dt>
              <dd className="text-right font-semibold">{qr.bank}</dd>
              <dt className="text-muted">Số tài khoản</dt>
              <dd className="text-right font-mono font-semibold">{qr.accountNumber}</dd>
              {qr.accountName && (
                <>
                  <dt className="text-muted">Chủ tài khoản</dt>
                  <dd className="text-right font-semibold">{qr.accountName}</dd>
                </>
              )}
              <dt className="text-muted">Số tiền</dt>
              <dd className="text-right font-bold">{vnd(qr.amount)}</dd>
              <dt className="text-muted">Nội dung</dt>
              <dd className="text-right font-mono font-bold">{qr.content}</dd>
            </dl>
          )}

          <p className="flex items-center gap-2 text-sm text-muted">
            <span aria-hidden className="inline-block h-2 w-2 animate-pulse rounded-full bg-primary" />
            Đang chờ khách chuyển khoản…
          </p>
        </div>
      )}

      {actionError && <Alert>{actionError}</Alert>}

      {order.paymentStatus === 'UNPAID' && (
        <Button className="w-full" disabled={busy} onClick={() => updatePayment('CASH')}>
          Đã thu tiền mặt
        </Button>
      )}
      {mismatch && role === 'ADMIN' && (
        <Button className="w-full" disabled={busy} onClick={() => updatePayment('RESOLVE')}>
          Đã xử lý xong khoản lệch
        </Button>
      )}
    </section>
  );
}
