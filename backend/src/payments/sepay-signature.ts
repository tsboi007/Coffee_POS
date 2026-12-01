import { createHmac, timingSafeEqual } from 'node:crypto';

/** SePay rejects nothing itself; we refuse requests whose timestamp is too far from now (replay). */
export const SEPAY_MAX_SKEW_SECONDS = 300;

export type SignatureCheck =
  | { ok: true }
  | { ok: false; reason: 'missing' | 'malformed' | 'stale' | 'mismatch' };

/** Signature SePay sends in `X-SePay-Signature`: `sha256=` + hex(HMAC-SHA256(secret, `${timestamp}.${rawBody}`)). */
export function signSepayPayload(secret: string, timestamp: string | number, rawBody: string | Buffer): string {
  const hmac = createHmac('sha256', secret);
  hmac.update(`${timestamp}.`);
  hmac.update(rawBody);
  return `sha256=${hmac.digest('hex')}`;
}

/**
 * Verifies a SePay webhook (HMAC-SHA256 mode) over the RAW request body bytes.
 * Constant-time comparison; timestamps older/newer than 5 minutes are rejected.
 */
export function verifySepaySignature(params: {
  secret: string;
  rawBody: Buffer | undefined;
  signature: string | undefined;
  timestamp: string | undefined;
  nowSeconds?: number;
}): SignatureCheck {
  const { secret, rawBody, signature, timestamp } = params;
  if (!rawBody || !signature || !timestamp) return { ok: false, reason: 'missing' };
  if (!/^\d{9,11}$/.test(timestamp) || !/^sha256=[0-9a-f]{64}$/i.test(signature)) {
    return { ok: false, reason: 'malformed' };
  }

  const now = params.nowSeconds ?? Math.floor(Date.now() / 1000);
  if (Math.abs(now - Number(timestamp)) > SEPAY_MAX_SKEW_SECONDS) return { ok: false, reason: 'stale' };

  const expected = Buffer.from(signSepayPayload(secret, timestamp, rawBody).toLowerCase());
  const actual = Buffer.from(signature.toLowerCase());
  if (expected.length !== actual.length || !timingSafeEqual(expected, actual)) {
    return { ok: false, reason: 'mismatch' };
  }
  return { ok: true };
}
