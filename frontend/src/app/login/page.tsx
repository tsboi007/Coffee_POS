'use client';

import { useRouter } from 'next/navigation';
import { FormEvent, useState } from 'react';
import { Alert, Button, inputCls } from '@/components/ui';
import { api } from '@/lib/api';
import { homeFor, saveSession } from '@/lib/session';
import type { Session } from '@/lib/types';

/** 01 · Đăng nhập (UC00) */
export default function LoginPage() {
  const router = useRouter();
  const [username, setUsername] = useState('');
  const [password, setPassword] = useState('');
  const [error, setError] = useState('');
  const [loading, setLoading] = useState(false);

  async function onSubmit(e: FormEvent) {
    e.preventDefault();
    setError('');
    setLoading(true);
    try {
      // The API sets the httpOnly auth cookie; only the user profile is kept client-side.
      const { user } = await api<Session>('/auth/login', {
        method: 'POST',
        body: { username, password },
        noRedirect: true,
      });
      saveSession({ user });
      router.replace(homeFor(user.role));
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Không đăng nhập được');
    } finally {
      setLoading(false);
    }
  }

  return (
    <main className="flex min-h-screen items-center justify-center p-4">
      <form onSubmit={onSubmit} className="w-full max-w-sm space-y-4 rounded-xl border border-line bg-surface p-8 shadow-sm">
        <div className="text-center">
          <p className="text-sm font-semibold tracking-widest text-primary uppercase">CoffeePOS</p>
          <h1 className="mt-1 text-2xl font-bold">Đăng nhập nhân viên</h1>
        </div>
        <div className="space-y-1">
          <label htmlFor="username" className="text-sm font-semibold">Tên đăng nhập</label>
          <input id="username" className={inputCls} autoComplete="username" value={username}
            onChange={(e) => setUsername(e.target.value)} placeholder="vd. thungan1" required />
        </div>
        <div className="space-y-1">
          <label htmlFor="password" className="text-sm font-semibold">Mật khẩu</label>
          <input id="password" type="password" className={inputCls} autoComplete="current-password"
            value={password} onChange={(e) => setPassword(e.target.value)} required />
        </div>
        {error && <Alert>{error}</Alert>}
        <Button type="submit" variant="primary" className="w-full py-3" disabled={loading}>
          {loading ? 'Đang đăng nhập…' : 'Đăng nhập'}
        </Button>
        <p className="text-center text-xs text-muted">Quên mật khẩu? Liên hệ chủ quán.</p>
      </form>
    </main>
  );
}
