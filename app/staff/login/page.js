'use client';

import { useEffect, useState } from 'react';
import { useRouter } from 'next/navigation';
import Link from 'next/link';
import { onStaffChange, staffApi, staffSignIn, staffSignOut } from '@/lib/staffAuth';

// EasyShip Accounts and hub admins sign in here with the same email and
// password they use in the EasyShip app. Riders work in the app only.
export default function StaffLoginPage() {
  const router = useRouter();
  const [email, setEmail] = useState('');
  const [password, setPassword] = useState('');
  const [error, setError] = useState('');
  const [busy, setBusy] = useState(false);
  const [checking, setChecking] = useState(true);

  const enter = async () => {
    const me = await staffApi('rider/me');
    if (!['accounts', 'admin'].includes(me.role) || me.status !== 'approved' || me.active === false) {
      await staffSignOut();
      throw new Error(me.role === 'rider'
        ? 'Riders use the EasyShip app. This sign-in is for hub admins and Accounts.'
        : 'This login is not an approved EasyShip hub admin or Accounts.');
    }
    router.replace('/staff');
  };

  useEffect(() => {
    let unsub = () => {};
    onStaffChange(async (user) => {
      if (user) {
        try {
          await enter();
          return;
        } catch (e) {
          setError(e.message);
        }
      }
      setChecking(false);
    }).then((u) => (unsub = u));
    return () => unsub();
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, []);

  const submit = async (e) => {
    e.preventDefault();
    setError('');
    setBusy(true);
    try {
      await staffSignIn(email, password);
      await enter();
    } catch (err) {
      const code = err?.code || '';
      setError(
        code.includes('invalid-credential') || code.includes('wrong-password') || code.includes('user-not-found')
          ? 'Wrong email or password.'
          : code.includes('too-many-requests')
            ? 'Too many tries. Wait a minute and try again.'
            : err.message || 'Could not sign in.',
      );
    } finally {
      setBusy(false);
    }
  };

  if (checking) {
    return (
      <div className="min-h-screen flex items-center justify-center bg-slate-950">
        <div className="w-10 h-10 border-4 border-emerald-500 border-t-transparent rounded-full animate-spin"></div>
      </div>
    );
  }

  return (
    <div className="min-h-screen flex items-center justify-center bg-slate-950 p-4">
      <div className="w-full max-w-md">
        <div className="text-center mb-8">
          <div className="inline-flex items-center justify-center w-16 h-16 bg-emerald-600 rounded-2xl mb-4 shadow-lg shadow-emerald-600/30">
            <svg className="w-9 h-9 text-white" fill="none" viewBox="0 0 24 24" stroke="currentColor" strokeWidth={1.8}>
              <path strokeLinecap="round" strokeLinejoin="round" d="M9 12l2 2 4-4m5.618-4.016A11.955 11.955 0 0112 2.944a11.955 11.955 0 01-8.618 3.04A12.02 12.02 0 003 9c0 5.591 3.824 10.29 9 11.622 5.176-1.332 9-6.03 9-11.622 0-1.042-.133-2.052-.382-3.016z" />
            </svg>
          </div>
          <h1 className="text-3xl font-bold text-white tracking-tight">
            Easyship<span className="text-emerald-500">.Staff</span>
          </h1>
          <p className="text-slate-400 mt-2 text-sm">Hub admins &amp; Accounts · use your EasyShip app login</p>
        </div>

        <div className="bg-slate-900 border border-slate-800 rounded-2xl p-8 shadow-2xl">
          {error && (
            <div className="bg-red-500/10 border border-red-500/30 text-red-400 px-4 py-3 rounded-xl mb-5 text-sm">{error}</div>
          )}
          <form onSubmit={submit} className="space-y-4">
            <div>
              <label className="block text-sm font-medium text-slate-300 mb-1.5" htmlFor="staff-email">Email</label>
              <input
                id="staff-email"
                type="email"
                autoComplete="username"
                value={email}
                onChange={(e) => setEmail(e.target.value)}
                className="w-full px-4 py-3 bg-slate-800 border border-slate-700 text-white placeholder-slate-500 rounded-xl focus:outline-none focus:border-emerald-500 focus:ring-2 focus:ring-emerald-500/20"
                placeholder="you@markaz.app"
                required
              />
            </div>
            <div>
              <label className="block text-sm font-medium text-slate-300 mb-1.5" htmlFor="staff-password">Password</label>
              <input
                id="staff-password"
                type="password"
                autoComplete="current-password"
                value={password}
                onChange={(e) => setPassword(e.target.value)}
                className="w-full px-4 py-3 bg-slate-800 border border-slate-700 text-white placeholder-slate-500 rounded-xl focus:outline-none focus:border-emerald-500 focus:ring-2 focus:ring-emerald-500/20"
                required
              />
            </div>
            <button
              type="submit"
              disabled={busy}
              className="w-full py-3 bg-emerald-600 hover:bg-emerald-500 text-white font-semibold rounded-xl transition-all disabled:opacity-50 disabled:cursor-not-allowed"
            >
              {busy ? 'Signing in…' : 'Sign in as staff'}
            </button>
          </form>
        </div>

        <p className="text-center text-slate-500 text-sm mt-6">
          A client?{' '}
          <Link href="/login" className="text-blue-400 hover:underline">Client sign-in</Link>
        </p>
      </div>
    </div>
  );
}
