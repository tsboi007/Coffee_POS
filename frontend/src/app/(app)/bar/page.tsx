'use client';

import { useCallback, useEffect, useState } from 'react';
import { Alert, Button } from '@/components/ui';
import { api } from '@/lib/api';
import { SOURCE_LABEL, STATUS_LABEL, time } from '@/lib/format';
import type { Order, OrderSource, OrderStatus } from '@/lib/types';

const COLUMNS: { status: OrderStatus; next: OrderStatus; action: string }[] = [
  { status: 'PENDING', next: 'PREPARING', action: 'Bắt đầu pha' },
  { status: 'PREPARING', next: 'READY', action: 'Xong' },
  { status: 'READY', next: 'SERVED', action: 'Đã giao' },
];

const SOURCE_TAG: Record<OrderSource, string> = {
  COUNTER: 'bg-bg text-muted border-line',
  GRABFOOD: 'bg-ok-soft text-ok border-ok/40',
  SHOPEEFOOD: 'bg-warn-soft text-warn border-warn/40',
};

type Filter = 'ALL' | OrderSource;

/** 04 · Quầy pha (UC07 · UC08) - tự làm mới mỗi 5 giây */
export default function BarPage() {
  const [orders, setOrders] = useState<Order[]>([]);
  const [filter, setFilter] = useState<Filter>('ALL');
  const [updatedAt, setUpdatedAt] = useState<Date | null>(null);
  const [error, setError] = useState('');

  const load = useCallback(async () => {
    try {
      setOrders(await api<Order[]>('/orders?status=PENDING&status=PREPARING&status=READY'));
      setUpdatedAt(new Date());
      setError('');
    } catch (e) {
      setError(e instanceof Error ? e.message : 'Không tải được đơn');
    }
  }, []);

  useEffect(() => {
    void load();
    const t = setInterval(load, 5000);
    return () => clearInterval(t);
  }, [load]);

  async function advance(o: Order, next: OrderStatus) {
    try {
      await api(`/orders/${o.id}/status`, { method: 'PATCH', body: { status: next } });
      await load();
    } catch (e) {
      setError(e instanceof Error ? e.message : 'Không cập nhật được đơn');
    }
  }

  const shown = orders.filter((o) => filter === 'ALL' || o.source === filter);
  const filters: Filter[] = ['ALL', 'COUNTER', 'GRABFOOD', 'SHOPEEFOOD'];

  return (
    <div className="space-y-4">
      <div className="flex flex-wrap items-center gap-2">
        {filters.map((f) => (
          <Button key={f} variant={filter === f ? 'primary' : 'secondary'} onClick={() => setFilter(f)}>
            {f === 'ALL' ? `Tất cả (${orders.length})` : SOURCE_LABEL[f]}
          </Button>
        ))}
        <span className="ml-auto text-xs text-muted">
          Tự làm mới mỗi 5 giây{updatedAt && ` · cập nhật ${updatedAt.toLocaleTimeString('vi-VN')}`}
        </span>
      </div>
      {error && <Alert>{error}</Alert>}
      <div className="grid gap-4 md:grid-cols-3">
        {COLUMNS.map((col) => {
          const list = shown.filter((o) => o.status === col.status);
          return (
            <section key={col.status} className="min-w-0 rounded-xl bg-line/40 p-3" aria-label={STATUS_LABEL[col.status]}>
              <h2 className="mb-3 px-1 text-base font-bold">
                {STATUS_LABEL[col.status]} <span className="font-normal text-muted">({list.length})</span>
              </h2>
              <div className="space-y-3">
                {list.length === 0 && <p className="px-1 py-6 text-center text-sm text-muted">Không có đơn</p>}
                {list.map((o) => (
                  <article key={o.id} className="rounded-lg border border-line bg-surface p-4">
                    <div className="flex items-center gap-2">
                      <span className="font-bold">{o.code}</span>
                      <span className={`rounded-full border px-2 py-0.5 text-xs font-semibold ${SOURCE_TAG[o.source]}`}>
                        {o.source === 'COUNTER' ? (o.counter ?? 'Quầy') : SOURCE_LABEL[o.source]}
                      </span>
                      <span className="ml-auto text-xs text-muted">{time(o.createdAt)}</span>
                    </div>
                    <ul className="my-3 space-y-1 text-sm">
                      {o.items.map((i) => (
                        <li key={i.id}><b className="tabular-nums">{i.qty}×</b> {i.productName} · <b>{i.size}</b></li>
                      ))}
                    </ul>
                    <Button variant={col.status === 'READY' ? 'secondary' : 'primary'} className="w-full"
                      onClick={() => advance(o, col.next)}>
                      {col.action}
                    </Button>
                  </article>
                ))}
              </div>
            </section>
          );
        })}
      </div>
    </div>
  );
}
