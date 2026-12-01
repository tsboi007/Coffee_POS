'use client';

import Link from 'next/link';
import { useParams } from 'next/navigation';
import { useEffect, useState } from 'react';
import { PaymentPanel } from '@/components/PaymentPanel';
import { Alert, Button } from '@/components/ui';
import { api } from '@/lib/api';
import { dateTime, vnd } from '@/lib/format';
import { getSession } from '@/lib/session';
import type { Order, Role } from '@/lib/types';

/** 03 · Hóa đơn (UC06) - mọi số tiền lấy từ phản hồi server */
export default function ReceiptPage() {
  const { code } = useParams<{ code: string }>();
  const [order, setOrder] = useState<Order | null>(null);
  const [error, setError] = useState('');
  const [role, setRole] = useState<Role | null>(null);

  useEffect(() => {
    setRole(getSession()?.user.role ?? null);
  }, []);

  useEffect(() => {
    api<Order>(`/orders/${encodeURIComponent(code)}`).then(setOrder).catch((e) => setError(e.message));
  }, [code]);

  if (error) return <Alert>{error}</Alert>;
  if (!order) return <p className="text-muted">Đang tải hóa đơn…</p>;

  return (
    <div className="space-y-6">
      <div className="print:hidden">
        <Alert tone="ok">Tạo đơn thành công. Mã đơn {order.code} đã gửi tới quầy pha.</Alert>
      </div>
      <div className="flex flex-wrap items-start justify-center gap-8">
        <article className="w-full max-w-[380px] rounded-lg border border-dashed border-line bg-surface p-6 font-mono text-sm print:border-0">
          <header className="text-center">
            <p className="text-lg font-bold tracking-widest">COFFEEPOS</p>
            <p className="mt-2 font-bold">HÓA ĐƠN BÁN HÀNG</p>
          </header>
          <dl className="my-4 grid grid-cols-2 gap-y-1">
            <dt className="text-muted">Mã đơn</dt><dd className="text-right font-bold">{order.code}</dd>
            <dt className="text-muted">Thời gian</dt><dd className="text-right">{dateTime(order.createdAt)}</dd>
            <dt className="text-muted">Thu ngân</dt>
            <dd className="text-right">{order.cashier?.fullName ?? '—'}{order.counter && ` · ${order.counter}`}</dd>
          </dl>
          <table className="w-full border-y border-dashed border-line">
            <thead>
              <tr className="text-xs text-muted">
                <th className="py-2 text-left font-normal">Món</th>
                <th className="py-2 text-center font-normal">SL</th>
                <th className="py-2 text-right font-normal">Thành tiền</th>
              </tr>
            </thead>
            <tbody>
              {order.items.map((i) => (
                <tr key={i.id}>
                  <td className="py-1">{i.productName} ({i.size})<br /><span className="text-xs text-muted">{vnd(i.unitPrice)}</span></td>
                  <td className="py-1 text-center">{i.qty}</td>
                  <td className="py-1 text-right">{vnd(i.lineTotal)}</td>
                </tr>
              ))}
            </tbody>
          </table>
          <div className="mt-3 flex justify-between text-base font-bold">
            <span>TỔNG CỘNG</span><span>{vnd(order.total)}</span>
          </div>
          {order.paymentStatus === 'PAID' && (
            <p className="mt-1 text-right text-xs">ĐÃ THANH TOÁN{order.paymentMethod === 'BANK_TRANSFER' ? ' · CHUYỂN KHOẢN' : order.paymentMethod === 'CASH' ? ' · TIỀN MẶT' : ''}</p>
          )}
          <p className="mt-6 text-center">Cảm ơn quý khách!</p>
        </article>
        <div className="flex w-full max-w-[320px] flex-col gap-3 print:hidden">
          <PaymentPanel order={order} role={role} onOrderChange={setOrder} />
          <Button variant="primary" className="py-3" onClick={() => window.print()}>In hóa đơn</Button>
          <Link href="/checkout" className="rounded-md border border-line bg-surface px-4 py-2 text-center text-sm font-semibold hover:bg-bg">
            Đơn mới
          </Link>
        </div>
      </div>
    </div>
  );
}
