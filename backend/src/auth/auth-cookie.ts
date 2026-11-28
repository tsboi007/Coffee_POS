import type { CookieOptions } from 'express';

/** httpOnly cookie carrying the JWT for the web app (not readable from JavaScript). */
export const AUTH_COOKIE = 'coffeepos_token';
export const AUTH_TTL_SECONDS = 12 * 60 * 60;

export function authCookieOptions(): CookieOptions {
  return {
    httpOnly: true,
    // Strict: the browser never sends the cookie on cross-site requests (CSRF protection).
    sameSite: 'strict',
    secure: process.env.NODE_ENV === 'production',
    path: '/api',
    maxAge: AUTH_TTL_SECONDS * 1000,
  };
}

/** Reads one cookie from a raw Cookie header without an extra parser dependency. */
export function readCookie(header: string | undefined, name: string): string | undefined {
  if (!header) return undefined;
  for (const part of header.split(';')) {
    const eq = part.indexOf('=');
    if (eq === -1) continue;
    if (part.slice(0, eq).trim() === name) {
      const value = part.slice(eq + 1).trim();
      try {
        return decodeURIComponent(value);
      } catch {
        return value;
      }
    }
  }
  return undefined;
}
