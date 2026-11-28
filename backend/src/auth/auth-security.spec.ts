import { readCookie } from './auth-cookie';
import { jwtSecret } from './jwt-secret';
import { loginRateLimit } from './login-throttler.guard';

describe('jwtSecret', () => {
  const strong = 'x'.repeat(32);

  it('production: missing secret stops the app', () => {
    expect(() => jwtSecret({ NODE_ENV: 'production' })).toThrow(/JWT_SECRET/);
  });

  it('production: default dev secret or short secret is rejected', () => {
    expect(() => jwtSecret({ NODE_ENV: 'production', JWT_SECRET: 'dev-secret-change-me' })).toThrow();
    expect(() => jwtSecret({ NODE_ENV: 'production', JWT_SECRET: 'short' })).toThrow();
  });

  it('production: strong secret is used', () => {
    expect(jwtSecret({ NODE_ENV: 'production', JWT_SECRET: strong })).toBe(strong);
  });

  it('development: falls back to dev secret', () => {
    expect(jwtSecret({ NODE_ENV: 'development' })).toBe('dev-secret-change-me');
    expect(jwtSecret({ JWT_SECRET: 'abc' })).toBe('abc');
  });
});

describe('readCookie', () => {
  it('finds a cookie among others', () => {
    expect(readCookie('a=1; coffeepos_token=abc.def; b=2', 'coffeepos_token')).toBe('abc.def');
  });

  it('returns undefined when missing or no header', () => {
    expect(readCookie('a=1', 'coffeepos_token')).toBeUndefined();
    expect(readCookie(undefined, 'coffeepos_token')).toBeUndefined();
    expect(readCookie('broken; x', 'coffeepos_token')).toBeUndefined();
  });

  it('decodes URL-encoded values and tolerates malformed encoding', () => {
    expect(readCookie('t=a%20b', 't')).toBe('a b');
    expect(readCookie('t=%E0%A4%A', 't')).toBe('%E0%A4%A');
  });
});

describe('loginRateLimit', () => {
  const saved = process.env.LOGIN_RATE_LIMIT;
  afterEach(() => {
    process.env.LOGIN_RATE_LIMIT = saved;
  });

  it('defaults to 5 and accepts a positive integer override', () => {
    delete process.env.LOGIN_RATE_LIMIT;
    expect(loginRateLimit()).toBe(5);
    process.env.LOGIN_RATE_LIMIT = '20';
    expect(loginRateLimit()).toBe(20);
  });

  it('ignores invalid values', () => {
    for (const v of ['0', '-1', 'abc', '2.5']) {
      process.env.LOGIN_RATE_LIMIT = v;
      expect(loginRateLimit()).toBe(5);
    }
  });
});
