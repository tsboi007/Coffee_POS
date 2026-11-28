import type { Role, Session } from './types';

const KEY = 'coffeepos.session';

export function getSession(): Session | null {
  if (typeof window === 'undefined') return null;
  try {
    const raw = window.localStorage.getItem(KEY);
    return raw ? (JSON.parse(raw) as Session) : null;
  } catch {
    return null;
  }
}

export function saveSession(s: Session) {
  window.localStorage.setItem(KEY, JSON.stringify(s));
}

export function clearSession() {
  try {
    window.localStorage.removeItem(KEY);
  } catch {
    /* ignore */
  }
}

/** Màn mặc định sau khi đăng nhập, theo vai. */
export function homeFor(role: Role): string {
  if (role === 'BARISTA') return '/bar';
  if (role === 'ADMIN') return '/products';
  return '/checkout';
}
