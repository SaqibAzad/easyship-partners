'use client';

// ============================================
// DASHBOARD INDEX PAGE (/dashboard)
// ============================================
// Redirects to /dashboard/book by default
// ============================================

import { useEffect } from 'react';
import { useRouter } from 'next/navigation';

export default function DashboardPage() {
  const router = useRouter();

  useEffect(() => {
    router.replace('/dashboard/book');
  }, [router]);

  return null;
}
