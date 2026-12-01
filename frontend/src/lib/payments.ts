import type { SepayTransaction } from './types';

/** A transaction needs the owner's attention when it matched nothing or left an order under/over-paid. */
export function needsReview(t: SepayTransaction): boolean {
  if (t.transferType === 'in' && t.matchResult === 'NO_ORDER') return true;
  return t.order?.paymentStatus === 'UNDERPAID' || t.order?.paymentStatus === 'OVERPAID';
}
