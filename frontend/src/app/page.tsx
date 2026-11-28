'use client';

import { useRouter } from 'next/navigation';
import { useEffect } from 'react';
import { getSession, homeFor } from '@/lib/session';

export default function Home() {
  const router = useRouter();
  useEffect(() => {
    const s = getSession();
    router.replace(s ? homeFor(s.user.role) : '/login');
  }, [router]);
  return null;
}
