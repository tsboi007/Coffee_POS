import { vi } from 'vitest';

/** Giả lập fetch: mỗi route khớp theo "METHOD path" trả về [status, body]. */
export function mockFetch(routes: Record<string, [number, unknown]>) {
  const fn = vi.fn(async (url: string, init?: RequestInit) => {
    const key = `${init?.method ?? 'GET'} ${url}`;
    const hit = routes[key];
    if (!hit) throw new Error(`Không có mock cho ${key}`);
    const [status, body] = hit;
    return new Response(status === 204 ? null : JSON.stringify(body), { status, headers: { 'Content-Type': 'application/json' } });
  });
  vi.stubGlobal('fetch', fn);
  return fn;
}

export const routerMock = { push: vi.fn(), replace: vi.fn(), back: vi.fn(), prefetch: vi.fn() };
