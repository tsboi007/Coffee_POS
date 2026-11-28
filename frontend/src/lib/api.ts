import { clearSession } from './session';

export class ApiError extends Error {
  constructor(
    message: string,
    public status: number,
  ) {
    super(message);
  }
}

interface Options extends Omit<RequestInit, 'body'> {
  body?: unknown;
  /** Không tự chuyển về /login khi 401 (dùng cho chính màn đăng nhập). */
  noRedirect?: boolean;
}

export async function api<T>(path: string, { body, noRedirect, headers, ...init }: Options = {}): Promise<T> {
  const res = await fetch(`/api${path}`, {
    ...init,
    // Auth travels in the httpOnly cookie (same origin; Next rewrites /api/* to the backend).
    credentials: 'same-origin',
    headers: { 'Content-Type': 'application/json', ...headers },
    body: body === undefined ? undefined : JSON.stringify(body),
    cache: 'no-store',
  });

  if (res.status === 401 && !noRedirect) {
    clearSession();
    window.location.href = '/login';
    throw new ApiError('Phiên đăng nhập đã hết hạn', 401);
  }

  const data = await res.json().catch(() => null);
  if (!res.ok) {
    const msg = data?.message;
    throw new ApiError(Array.isArray(msg) ? msg.join('. ') : (msg ?? `Lỗi ${res.status}`), res.status);
  }
  return data as T;
}
