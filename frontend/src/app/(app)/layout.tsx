'use client';

import Link from 'next/link';
import { usePathname, useRouter } from 'next/navigation';
import { useEffect, useState } from 'react';
import { Button } from '@/components/ui';
import { api } from '@/lib/api';
import { clearSession, getSession } from '@/lib/session';
import type { Role, SessionUser } from '@/lib/types';

const NAV: { href: string; label: string; roles: Role[] }[] = [
  { href: '/checkout', label: 'Bán hàng', roles: ['CASHIER', 'ADMIN'] },
  { href: '/bar', label: 'Quầy pha', roles: ['BARISTA', 'ADMIN'] },
  { href: '/products', label: 'Sản phẩm', roles: ['ADMIN'] },
  { href: '/payments', label: 'Giao dịch', roles: ['ADMIN'] },
];

const ROLE_LABEL: Record<Role, string> = { ADMIN: 'Chủ quán', CASHIER: 'Thu ngân', BARISTA: 'Pha chế' };

export default function AppLayout({ children }: { children: React.ReactNode }) {
  const router = useRouter();
  const pathname = usePathname();
  const [user, setUser] = useState<SessionUser | null>(null);

  useEffect(() => {
    const s = getSession();
    if (!s) router.replace('/login');
    else setUser(s.user);
  }, [router]);

  async function logout() {
    // Clear the httpOnly cookie server-side; leave locally even if the request fails.
    await api('/auth/logout', { method: 'POST', noRedirect: true }).catch(() => undefined);
    clearSession();
    router.replace('/login');
  }

  if (!user) return null;

  const allowed = NAV.find((n) => pathname.startsWith(n.href));
  const forbidden = allowed && !allowed.roles.includes(user.role);

  return (
    <div className="flex min-h-screen flex-col">
      <header className="border-b border-line bg-surface print:hidden">
        <div className="mx-auto flex max-w-7xl flex-wrap items-center gap-4 px-4 py-3">
          <span className="text-lg font-bold">CoffeePOS</span>
          <nav className="flex gap-1" aria-label="Điều hướng chính">
            {NAV.filter((n) => n.roles.includes(user.role)).map((n) => (
              <Link key={n.href} href={n.href}
                className={`rounded-md px-3 py-1.5 text-sm font-semibold ${pathname.startsWith(n.href) ? 'bg-ink text-surface' : 'text-muted hover:bg-bg'}`}>
                {n.label}
              </Link>
            ))}
          </nav>
          <div className="ml-auto flex items-center gap-3 text-sm">
            <span>
              {ROLE_LABEL[user.role]}: <b>{user.fullName}</b>
              {user.counter && <span className="text-muted"> · {user.counter}</span>}
            </span>
            <Button onClick={logout}>Đăng xuất</Button>
          </div>
        </div>
      </header>
      <main className="mx-auto w-full max-w-7xl flex-1 px-4 py-6">
        {forbidden ? <p className="text-danger">Bạn không có quyền xem màn này.</p> : children}
      </main>
    </div>
  );
}
