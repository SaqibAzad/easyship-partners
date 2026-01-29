'use client';

// ============================================
// DASHBOARD LAYOUT
// ============================================
// This layout wraps all dashboard pages (/dashboard/*)
// It provides:
// 1. Auth protection (redirects to login if not logged in)
// 2. Common header for all dashboard pages
//
// NEXT.JS LAYOUTS:
// - Layouts wrap child pages
// - They don't re-render when navigating between child pages
// - Great for shared UI like headers, sidebars
// ============================================

import { useEffect } from 'react';
import { useRouter } from 'next/navigation';
import { useAuth } from '@/contexts/AuthContext';
import Header from '@/components/Header';

export default function DashboardLayout({ children }) {
  const { user, loading } = useAuth();
  const router = useRouter();

  // ============================================
  // AUTH PROTECTION
  // ============================================
  // If user is not logged in, redirect to login page
  // This runs on every dashboard page automatically
  // ============================================
  useEffect(() => {
    if (!loading && !user) {
      router.push('/login');
    }
  }, [user, loading, router]);

  // Show loading while checking auth
  if (loading) {
    return (
      <div className="min-h-screen flex items-center justify-center">
        <div className="w-10 h-10 border-4 border-blue-500 border-t-transparent rounded-full animate-spin"></div>
      </div>
    );
  }

  // Don't render if not logged in (will redirect)
  if (!user) {
    return null;
  }

  return (
    <div className="min-h-screen bg-gray-50">
      <Header />
      <main className="max-w-6xl mx-auto p-6">
        {children}
      </main>
    </div>
  );
}
