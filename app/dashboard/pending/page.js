'use client';

import { useAuth } from '@/contexts/AuthContext';

export default function PendingPage() {
  const { user, logout } = useAuth();

  return (
    <div className="min-h-screen bg-slate-950 flex items-center justify-center p-4">
      <div className="text-center max-w-md">
        {/* Icon */}
        <div className="inline-flex items-center justify-center w-20 h-20 bg-slate-800 border border-slate-700 rounded-2xl mb-6">
          <svg className="w-10 h-10 text-blue-400" fill="none" viewBox="0 0 24 24" stroke="currentColor" strokeWidth={1.5}>
            <path strokeLinecap="round" strokeLinejoin="round" d="M9 12l2 2 4-4m5.618-4.016A11.955 11.955 0 0112 2.944a11.955 11.955 0 01-8.618 3.04A12.02 12.02 0 003 9c0 5.591 3.824 10.29 9 11.622 5.176-1.332 9-6.03 9-11.622 0-1.042-.133-2.052-.382-3.016z" />
          </svg>
        </div>

        <h1 className="text-2xl font-bold text-white mb-3">Account Under Review</h1>
        <p className="text-slate-400 leading-relaxed mb-2">
          Your partner account is being set up. You&apos;ll receive an email once you&apos;re ready to start shipping.
        </p>
        <p className="text-slate-500 text-sm mb-8">
          This usually takes 1–2 business days.
        </p>

        {user?.email && (
          <div className="bg-slate-800 border border-slate-700 rounded-xl px-5 py-3 mb-8 inline-block">
            <p className="text-xs text-slate-500 mb-0.5">Registered as</p>
            <p className="text-slate-200 font-medium text-sm">{user.email}</p>
          </div>
        )}

        <div>
          <button
            onClick={logout}
            className="px-6 py-2.5 bg-slate-800 border border-slate-700 text-slate-300 text-sm font-medium
                       rounded-xl hover:bg-slate-700 hover:text-white transition-all"
          >
            Sign Out
          </button>
        </div>

        <div className="mt-10 flex items-center justify-center gap-2 text-slate-700 text-xs">
          <div className="w-16 h-px bg-slate-800"></div>
          <span>Easyship.Partners</span>
          <div className="w-16 h-px bg-slate-800"></div>
        </div>
      </div>
    </div>
  );
}
