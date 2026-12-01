import { PaymentStatus } from '@prisma/client';
import {
  bankAccountFromEnv,
  extractOrderCode,
  parseSepayDate,
  paymentStatusFor,
  transferContentFor,
  vietQrUrl,
} from './payment-matching';
import { signSepayPayload, verifySepaySignature } from './sepay-signature';

const SECRET = 'unit-secret';
const BODY = Buffer.from('{"id":1,"transferAmount":45000}');
const NOW = 1_764_500_000;

describe('verifySepaySignature', () => {
  const sig = signSepayPayload(SECRET, NOW, BODY);
  const check = (over: Partial<Parameters<typeof verifySepaySignature>[0]>) =>
    verifySepaySignature({ secret: SECRET, rawBody: BODY, signature: sig, timestamp: String(NOW), nowSeconds: NOW, ...over });

  it('accepts a valid signature (case-insensitive hex)', () => {
    expect(check({})).toEqual({ ok: true });
    expect(check({ signature: sig.toUpperCase().replace('SHA256=', 'sha256=') })).toEqual({ ok: true });
  });

  it('rejects missing headers or body', () => {
    expect(check({ signature: undefined })).toEqual({ ok: false, reason: 'missing' });
    expect(check({ timestamp: undefined })).toEqual({ ok: false, reason: 'missing' });
    expect(check({ rawBody: undefined })).toEqual({ ok: false, reason: 'missing' });
  });

  it('rejects malformed signature or timestamp', () => {
    expect(check({ signature: 'abc' })).toEqual({ ok: false, reason: 'malformed' });
    expect(check({ signature: sig.replace('sha256=', 'md5=') })).toEqual({ ok: false, reason: 'malformed' });
    expect(check({ timestamp: 'yesterday' })).toEqual({ ok: false, reason: 'malformed' });
  });

  it('rejects timestamps more than 5 minutes away (replay)', () => {
    expect(check({ nowSeconds: NOW + 301 })).toEqual({ ok: false, reason: 'stale' });
    expect(check({ nowSeconds: NOW - 301 })).toEqual({ ok: false, reason: 'stale' });
    expect(check({ nowSeconds: NOW + 300 })).toEqual({ ok: true });
  });

  it('rejects a tampered body, another timestamp or another secret', () => {
    expect(check({ rawBody: Buffer.from('{"id":1,"transferAmount":4500000}') })).toEqual({ ok: false, reason: 'mismatch' });
    expect(check({ timestamp: String(NOW + 1) })).toEqual({ ok: false, reason: 'mismatch' });
    expect(check({ secret: 'other' })).toEqual({ ok: false, reason: 'mismatch' });
  });
});

describe('extractOrderCode', () => {
  it.each([
    ['CP000123', 'bat ky', 'CP-000123'],
    ['cp000123', '', 'CP-000123'],
    [null, 'CP000045 chuyen tien', 'CP-000045'],
    [null, 'MBVCB.123456.CP-000045.ca phe', 'CP-000045'],
    [null, 'NGUYEN VAN A chuyen tien cp000007', 'CP-000007'],
  ])('code=%p content=%p → %p', (code, content, expected) => {
    expect(extractOrderCode(code, content)).toBe(expected);
  });

  it.each([
    [null, 'chuyen tien ca phe'],
    [null, 'CP12345 thieu so'],
    [null, 'CP0001234 qua dai'],
    ['', 'GRAB-123'],
  ])('no order code: code=%p content=%p', (code, content) => {
    expect(extractOrderCode(code, content)).toBeNull();
  });

  it('QR content round-trips to the order code', () => {
    expect(transferContentFor('CP-000123')).toBe('CP000123');
    expect(extractOrderCode(null, transferContentFor('CP-000123'))).toBe('CP-000123');
  });
});

describe('paymentStatusFor', () => {
  it('maps paid amount vs total', () => {
    expect(paymentStatusFor(0, 45_000)).toBe(PaymentStatus.UNPAID);
    expect(paymentStatusFor(45_000, 45_000)).toBe(PaymentStatus.PAID);
    expect(paymentStatusFor(40_000, 45_000)).toBe(PaymentStatus.UNDERPAID);
    expect(paymentStatusFor(50_000, 45_000)).toBe(PaymentStatus.OVERPAID);
  });
});

describe('parseSepayDate', () => {
  it('parses Vietnam local time (UTC+7)', () => {
    expect(parseSepayDate('2024-07-02 11:08:33')?.toISOString()).toBe('2024-07-02T04:08:33.000Z');
  });

  it('rejects other formats and impossible dates', () => {
    expect(parseSepayDate('2024-07-02T11:08:33Z')).toBeNull();
    expect(parseSepayDate('02/07/2024 11:08')).toBeNull();
    expect(parseSepayDate('2024-13-45 99:99:99')).toBeNull();
  });
});

describe('bank account + VietQR', () => {
  it('requires bank and account number', () => {
    expect(bankAccountFromEnv({})).toBeNull();
    expect(bankAccountFromEnv({ SEPAY_BANK: 'Vietcombank' })).toBeNull();
    expect(bankAccountFromEnv({ SEPAY_BANK: ' Vietcombank ', SEPAY_ACCOUNT_NUMBER: ' 0123 ' })).toEqual({
      bank: 'Vietcombank',
      accountNumber: '0123',
      accountName: '',
    });
  });

  it('builds the documented vietqr.app URL', () => {
    const url = new URL(vietQrUrl({ bank: 'Vietcombank', accountNumber: '0123456789', accountName: 'A' }, 45_000, 'CP000001'));
    expect(url.origin + url.pathname).toBe('https://vietqr.app/img');
    expect(Object.fromEntries(url.searchParams)).toEqual({
      acc: '0123456789',
      bank: 'Vietcombank',
      amount: '45000',
      des: 'CP000001',
      template: 'compact',
    });
  });
});
