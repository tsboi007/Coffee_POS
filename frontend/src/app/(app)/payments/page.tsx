'use client';

import Link from 'next/link';
import { useCallback, useEffect, useState } from 'react';
import { Alert, Button } from '@/components/ui';
import { api } from '@/lib/api';
import { dateTime, MATCH_RESULT_LABEL, PAYMENT_STATUS_LABEL, vnd } from '@/lib/format';
import { needsReview } from '@/lib/payments';
import type { SepayMatchResult, SepayTransaction } from '@/lib/types';

const FILTERS: { value: '' | SepayMatchResult | 'REVIEW'; label: string }[] = [
  { value: '', label: 'Tất cả' },
  { value: 'REVIEW', label: 'Cần kiểm tra' },
  { value: 'MATCHED', label: 'Khớp đơn' },
  { value: 'NO_ORDER', label: 'Không khớp đơn' },
  { value: 'OUTGOING', label: 'Tiền ra' },
];

/** Giao dịch SePay - chủ quán đối soát tiền chuyển khoản. */
export default function PaymentsPage() {
  const [rows, setRows] = useState<SepayTransaction[] | null>(null);
  const [filter, setFilter] = useState<(typeof FILTERS)[number]['value']>('');
  const [error, setError] = useState('');

  const load = useCallback(() => {
    setError('');
    const q = filter && filter !== 'REVIEW' ? `?result=${filter}` : '';
    api<SepayTransaction[]>(`/payments/sepay${q}`)
      .then(setRows)
      .catch((e: unknown) => setError(e instanceof Error ? e.message : 'Không tải được giao dịch'));
  }, [filter]);

  useEffect(load, [load]);

  const shown = filter === 'REVIEW' ? rows?.filter(needsReview) : rows;

  return (
    <div className="space-y-4">
      <div className="flex flex-wrap items-center justify-between gap-3">
        <h1 className="text-xl font-bold">Giao dịch SePay</h1>
        <Button onClick={load}>Làm mới</Button>
      </div>

      <div role="group" aria-label="Lọc giao dịch" className="flex flex-wrap gap-2">
        {FILTERS.map((f) => (
          <button
            key={f.value || 'all'}
            type="button"
            aria-pressed={filter === f.value}
            onClick={() => setFilter(f.value)}
            className={`min-h-11 rounded-full border px-4 text-sm font-semibold focus-visible:outline-2 focus-visible:outline-primary ${
              filter === f.value ? 'border-ink bg-ink text-surface' : 'border-line bg-surface hover:bg-bg'
            }`}
          >
            {f.label}
          </button>
        ))}
      </div>

      {error && <Alert>{error}</Alert>}
      {!shown && !error && <p className="text-muted">Đang tải…</p>}
      {shown && shown.length === 0 && <p className="text-muted">Chưa có giao dịch nào.</p>}

      {shown && shown.length > 0 && (
        <div className="overflow-x-auto rounded-lg border border-line bg-surface">
          <table className="w-full min-w-[720px] text-sm">
            <thead className="bg-bg text-left text-xs text-muted">
              <tr>
                <th scope="col" className="px-3 py-2 font-semibold">Thời gian</th>
                <th scope="col" className="px-3 py-2 font-semibold">Nội dung</th>
                <th scope="col" className="px-3 py-2 text-right font-semibold">Số tiền</th>
                <th scope="col" className="px-3 py-2 font-semibold">Kết quả</th>
                <th scope="col" className="px-3 py-2 font-semibold">Đơn</th>
              </tr>
            </thead>
            <tbody>
              {shown.map((t) => (
                <tr key={t.id} className={`border-t border-line ${needsReview(t) ? 'bg-warn-soft' : ''}`}>
                  <td className="px-3 py-2 whitespace-nowrap">{dateTime(t.transactionDate)}</td>
                  <td className="px-3 py-2">
                    <span className="font-mono">{t.content}</span>
                    <br />
                    <span className="text-xs text-muted">{t.gateway} · #{t.id}{t.referenceCode && ` · ${t.referenceCode}`}</span>
                  </td>
                  <td className={`px-3 py-2 text-right font-semibold whitespace-nowrap ${t.transferType === 'out' ? 'text-danger' : ''}`}>
                    {t.transferType === 'out' ? '−' : '+'}{vnd(t.transferAmount)}
                  </td>
                  <td className="px-3 py-2">{MATCH_RESULT_LABEL[t.matchResult]}</td>
                  <td className="px-3 py-2">
                    {t.order ? (
                      <>
                        <Link href={`/receipt/${t.order.code}`} className="font-semibold text-primary underline">
                          {t.order.code}
                        </Link>
                        <br />
                        <span className="text-xs">
                          {PAYMENT_STATUS_LABEL[t.order.paymentStatus]} · {vnd(t.order.paidAmount)}/{vnd(t.order.total)}
                        </span>
                      </>
                    ) : (
                      '—'
                    )}
                  </td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      )}
    </div>
  );
}
