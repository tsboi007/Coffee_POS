import { clearSession, getSession } from './session';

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
  const session = getSession();
  const res = await fetch(`/api${path}`, {
    ...init,
    headers: {
      'Content-Type': 'application/json',
      ...(session ? { Authorization: `Bearer ${session.accessToken}` } : {}),
      ...headers,
    },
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
