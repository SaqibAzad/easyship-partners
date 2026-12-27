'use client';

// ============================================
// HEADER COMPONENT
// ============================================
// Reusable header with logo, navigation, and user menu
// ============================================

import Link from 'next/link';
import { usePathname } from 'next/navigation';
import { useAuth } from '@/contexts/AuthContext';

export default function Header() {
  const pathname = usePathname();
  const { user, logout } = useAuth();

  // Navigation tabs
  const tabs = [
    { href: '/dashboard', label: 'Overview', icon: 'chart' },
    { href: '/dashboard/book', label: 'Book', icon: 'plus' },
    { href: '/dashboard/orders', label: 'Orders', icon: 'list' },
    { href: '/dashboard/attempts', label: 'Failed delivery attempts', icon: 'alert' },
    { href: '/dashboard/requests', label: 'Requests', icon: 'replay' },
    { href: '/dashboard/payments', label: 'Payments', icon: 'money' },
    { href: '/dashboard/track', label: 'Track', icon: 'search' },
    { href: '/dashboard/profile', label: 'Profile', icon: 'profile' },
  ];

  // Check if current path matches tab
  const isActive = (href) => pathname === href || (href === '/dashboard/orders' && pathname?.startsWith('/dashboard/parcels'));

  return (
    <header className="bg-white border-b border-gray-200 px-6 py-4 flex items-center justify-between gap-4 sticky top-0 z-50">
      {/* Logo */}
      <div className="flex items-center gap-3 shrink-0">
        <div className="w-10 h-10 bg-blue-500 rounded-xl flex items-center justify-center">
          <svg className="w-6 h-6 text-white" fill="none" viewBox="0 0 24 24" stroke="currentColor" strokeWidth={2}>
            <path strokeLinecap="round" strokeLinejoin="round" d="M20 7l-8-4-8 4m16 0l-8 4m8-4v10l-8 4m0-10L4 7m8 4v10M4 7v10l8 4" />
          </svg>
        </div>
        <span className="text-gray-900 font-bold text-xl">
          Easyship<span className="text-blue-500">.Partners</span>
        </span>
      </div>

      {/* Navigation */}
      <nav className="flex gap-1.5 min-w-0">
        {tabs.map((tab) => (
          <Link
            key={tab.href}
            href={tab.href}
            className={`px-3 py-2 rounded-lg text-sm font-medium flex items-center gap-1.5 whitespace-nowrap transition-all [&>svg]:hidden 2xl:[&>svg]:block
              ${isActive(tab.href)
                ? 'bg-blue-600 text-white'
                : 'text-gray-600 border border-gray-200 hover:bg-gray-50 hover:text-gray-900'
              }`}
          >
            {tab.icon === 'chart' && (
              <svg className="w-4 h-4" fill="none" viewBox="0 0 24 24" stroke="currentColor" strokeWidth={2}>
                <path strokeLinecap="round" strokeLinejoin="round" d="M9 19V13m4 6V9m4 10V5M5 19v-3" />
              </svg>
            )}
            {tab.icon === 'alert' && (
              <svg className="w-4 h-4" fill="none" viewBox="0 0 24 24" stroke="currentColor" strokeWidth={2}>
                <path strokeLinecap="round" strokeLinejoin="round" d="M12 9v2m0 4h.01M10.3 3.9L1.8 18a2 2 0 001.7 3h17a2 2 0 001.7-3L13.7 3.9a2 2 0 00-3.4 0z" />
              </svg>
            )}
            {tab.icon === 'replay' && (
              <svg className="w-4 h-4" fill="none" viewBox="0 0 24 24" stroke="currentColor" strokeWidth={2}>
                <path strokeLinecap="round" strokeLinejoin="round" d="M4 4v5h5M20 20v-5h-5M5.1 15A8 8 0 0019 13M18.9 9A8 8 0 005 11" />
              </svg>
            )}
            {tab.icon === 'money' && (
              <svg className="w-4 h-4" fill="none" viewBox="0 0 24 24" stroke="currentColor" strokeWidth={2}>
                <path strokeLinecap="round" strokeLinejoin="round" d="M17 9V7a2 2 0 00-2-2H5a2 2 0 00-2 2v6a2 2 0 002 2h2m2 4h10a2 2 0 002-2v-6a2 2 0 00-2-2H9a2 2 0 00-2 2v6a2 2 0 002 2zm7-5a2 2 0 11-4 0 2 2 0 014 0z" />
              </svg>
            )}
            {tab.icon === 'plus' && (
              <svg className="w-4 h-4" fill="none" viewBox="0 0 24 24" stroke="currentColor" strokeWidth={2}>
                <path strokeLinecap="round" strokeLinejoin="round" d="M12 4v16m8-8H4" />
              </svg>
            )}
            {tab.icon === 'list' && (
              <svg className="w-4 h-4" fill="none" viewBox="0 0 24 24" stroke="currentColor" strokeWidth={2}>
                <path strokeLinecap="round" strokeLinejoin="round" d="M9 5H7a2 2 0 00-2 2v12a2 2 0 002 2h10a2 2 0 002-2V7a2 2 0 00-2-2h-2M9 5a2 2 0 002 2h2a2 2 0 002-2M9 5a2 2 0 012-2h2a2 2 0 012 2" />
              </svg>
            )}
            {tab.icon === 'search' && (
              <svg className="w-4 h-4" fill="none" viewBox="0 0 24 24" stroke="currentColor" strokeWidth={2}>
                <path strokeLinecap="round" strokeLinejoin="round" d="M21 21l-6-6m2-5a7 7 0 11-14 0 7 7 0 0114 0z" />
              </svg>
            )}
            {tab.icon === 'profile' && (
              <svg className="w-4 h-4" fill="none" viewBox="0 0 24 24" stroke="currentColor" strokeWidth={2}>
                <path strokeLinecap="round" strokeLinejoin="round" d="M16 7a4 4 0 11-8 0 4 4 0 018 0zM12 14a7 7 0 00-7 7h14a7 7 0 00-7-7z" />
              </svg>
            )}
            {tab.label}
          </Link>
        ))}
      </nav>

      {/* User Menu */}
      <div className="flex items-center gap-4 shrink-0">
        <span className="hidden 2xl:inline text-gray-500 text-sm max-w-[180px] truncate">
          {user?.email}
        </span>
        <button
          onClick={logout}
          className="px-4 py-2 bg-white border border-gray-200 text-gray-700 text-sm font-medium
                     rounded-lg hover:bg-red-50 hover:border-red-200 hover:text-red-700 transition-all"
        >
          Logout
        </button>
      </div>
    </header>
  );
}
