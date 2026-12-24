'use client';

// ============================================
// FAILED ATTEMPTS (/dashboard/attempts)
// ============================================
// Parcels the rider could not deliver, with what the rider actually did
// (calls, talk time, location) and a way to tell EasyShip what to do next.
// ============================================

import { useCallback, useEffect, useMemo, useState } from 'react';
import Link from 'next/link';
import { useAuth } from '@/contexts/AuthContext';
import { clientApi, formatWhen, rupees } from '@/lib/clientApi';
import TrustBadge from '@/components/TrustBadge';
import InstructionForm from '@/components/InstructionForm';

const BADGE = {
  good: 'bg-emerald-50 text-emerald-800 border-emerald-200',
  warn: 'bg-amber-50 text-amber-800 border-amber-200',
  bad: 'bg-red-50 text-red-800 border-red-200',
  neutral: 'bg-gray-50 text-gray-600 border-gray-200',
};

function talk(seconds) {
  if (!seconds) return '0:00';
  return `${Math.floor(seconds / 60)}:${String(seconds % 60).padStart(2, '0')}`;
}

const SORTS = [
  ['attempt_desc', 'Latest attempt first'],
  ['attempt_asc', 'Oldest attempt first'],
  ['booked_desc', 'Newest booking first'],
  ['booked_asc', 'Oldest booking first'],
  ['value_desc', 'Highest order value'],
  ['value_asc', 'Lowest order value'],
  ['attempts_desc', 'Most attempts'],
];

const time = (v) => (v ? new Date(v).getTime() : 0);

function sortRows(rows, key) {
  const by = {
    attempt_desc: (a, b) => time(b.last_attempt?.at) - time(a.last_attempt?.at),
    attempt_asc: (a, b) => time(a.last_attempt?.at) - time(b.last_attempt?.at),
    booked_desc: (a, b) => time(b.booked_at) - time(a.booked_at),
    booked_asc: (a, b) => time(a.booked_at) - time(b.booked_at),
    value_desc: (a, b) => b.cod - a.cod,
    value_asc: (a, b) => a.cod - b.cod,
    attempts_desc: (a, b) => b.attempts - a.attempts || time(b.last_attempt?.at) - time(a.last_attempt?.at),
  }[key];
  return [...rows].sort(by);
}

// Every word must appear somewhere in the parcel's text. Phone numbers match
// on digits, so 0300 123 and +92300123 both find +92300123....
function matches(a, words) {
  if (!words.length) return true;
  const text = [
    a.tracking_id, a.order_ref, a.customer_name, a.customer_phone, a.city, a.address,
    a.last_attempt?.reason, a.last_attempt?.rider_name, a.instruction?.label,
  ].filter(Boolean).join(' ').toLowerCase();
  const digits = (a.customer_phone || '').replace(/\D/g, '');
  return words.every((w) => {
    if (text.includes(w)) return true;
    const d = w.replace(/\D/g, '').replace(/^(92|0)/, '');
    return d.length >= 4 && d === w.replace(/[\s+-]/g, '').replace(/^(92|0)/, '') && digits.includes(d);
  });
}

function AttemptCard({ a, getToken, onSaved }) {
  const [open, setOpen] = useState(false);
  const last = a.last_attempt;
  return (
    <article className="bg-white rounded-2xl border border-gray-200 p-5">
      <div className="flex flex-wrap items-start justify-between gap-3">
        <div className="min-w-0">
          <div className="flex flex-wrap items-center gap-2">
            <Link href={`/dashboard/parcels/${encodeURIComponent(a.tracking_id)}`} className="font-mono text-sm font-semibold text-blue-600 hover:underline">
              {a.tracking_id}
            </Link>
            {a.order_ref && <span className="text-xs text-gray-500">Order {a.order_ref}</span>}
            {a.booked_at && <span className="text-xs text-gray-500">· Booked {formatWhen(a.booked_at)}</span>}
            <span className="text-xs font-semibold text-rose-700 bg-rose-50 px-2 py-0.5 rounded-lg">
              {a.attempts > 1 ? `${a.attempts} attempts` : '1 attempt'}
            </span>
          </div>
          <p className="mt-1 text-sm text-gray-900 font-medium">
            {a.customer_name || 'Customer'} · {a.customer_phone}
          </p>
          <p className="text-sm text-gray-500 truncate">{[a.address, a.city].filter(Boolean).join(', ')}</p>
        </div>
        <div className="text-right">
          <p className="text-lg font-bold text-gray-900 tabular-nums">{a.cod ? rupees(a.cod) : 'Prepaid'}</p>
          <TrustBadge trust={a.trust} />
        </div>
      </div>

      {last && (
        <div className="mt-4 rounded-xl bg-gray-50 border border-gray-100 p-4">
          <p className="text-sm">
            <span className="font-semibold text-gray-900">{last.reason}</span>
            <span className="text-gray-500"> · {formatWhen(last.at)}{last.rider_name ? ` · ${last.rider_name}` : ''}</span>
          </p>
          <div className="mt-3 grid grid-cols-3 gap-3 text-center">
            <div><p className="text-lg font-bold tabular-nums">{a.calls.placed}</p><p className="text-xs text-gray-500">Calls made</p></div>
            <div><p className="text-lg font-bold tabular-nums">{a.calls.answered}</p><p className="text-xs text-gray-500">Answered</p></div>
            <div><p className="text-lg font-bold tabular-nums">{talk(a.calls.talk_seconds)}</p><p className="text-xs text-gray-500">Talk time</p></div>
          </div>
          <div className="mt-3 flex flex-wrap gap-2">
            {a.badges.map((b) => (
              <span key={b.text} className={`text-xs font-medium border px-2 py-1 rounded-lg ${BADGE[b.tone] || BADGE.neutral}`}>{b.text}</span>
            ))}
            {last.location && (
              <a href={last.location.maps_url} target="_blank" rel="noreferrer" className="text-xs font-medium text-blue-600 px-2 py-1 hover:underline">
                Where the rider was →
              </a>
            )}
          </div>
        </div>
      )}

      <div className="mt-4">
        {a.instruction && !open ? (
          <div className="flex flex-wrap items-center justify-between gap-2 rounded-xl border border-blue-200 bg-blue-50 px-4 py-3">
            <p className="text-sm text-blue-900">
              <strong>Sent:</strong> {a.instruction.label}
              {a.instruction.note ? ` · “${a.instruction.note}”` : ''}
              <span className="text-blue-700"> · {formatWhen(a.instruction.created_at)}</span>
            </p>
            <button onClick={() => setOpen(true)} className="text-sm font-medium text-blue-700 hover:underline">Change</button>
          </div>
        ) : open ? (
          <InstructionForm
            trackingId={a.tracking_id}
            getToken={getToken}
            current={a.instruction}
            onCancel={() => setOpen(false)}
            onDone={(saved) => { setOpen(false); onSaved(a.tracking_id, saved); }}
          />
        ) : (
          <button onClick={() => setOpen(true)} className="w-full sm:w-auto px-5 py-2.5 bg-blue-600 text-white text-sm font-semibold rounded-xl hover:bg-blue-700">
            Tell EasyShip what to do
          </button>
        )}
      </div>
    </article>
  );
}

export default function AttemptsPage() {
  const { getToken } = useAuth();
  const [rows, setRows] = useState(null);
  const [error, setError] = useState(null);
  const [filter, setFilter] = useState('todo');
  const [query, setQuery] = useState('');
  const [sort, setSort] = useState('attempt_desc');

  const load = useCallback(async () => {
    try {
      setRows(await clientApi(getToken, 'attempts'));
      setError(null);
    } catch (err) {
      setError(err.message);
    }
  }, [getToken]);

  useEffect(() => { load(); }, [load]);

  const onSaved = (tid, saved) => setRows((rs) => rs.map((r) => (r.tracking_id === tid ? { ...r, instruction: saved } : r)));

  const todo = (rows || []).filter((r) => !r.instruction);
  const words = query.toLowerCase().split(/\s+/).filter(Boolean);
  const shown = useMemo(
    () => sortRows((filter === 'todo' ? todo : rows || []).filter((r) => matches(r, words)), sort),
    // eslint-disable-next-line react-hooks/exhaustive-deps
    [rows, filter, query, sort],
  );

  return (
    <div className="space-y-5">
      <div className="flex flex-wrap items-end justify-between gap-4">
        <div>
          <h1 className="text-2xl font-bold text-gray-900">Failed attempts</h1>
          <p className="text-gray-500 text-sm">What the rider did, and what you want done next. The rider sees your instruction when they scan the parcel.</p>
        </div>
        <div className="inline-flex bg-white border border-gray-200 rounded-xl p-1" role="group" aria-label="Show">
          {[['todo', `Needs your answer (${todo.length})`], ['all', `All (${rows?.length || 0})`]].map(([k, label]) => (
            <button key={k} onClick={() => setFilter(k)} aria-pressed={filter === k}
              className={`px-3 py-1.5 text-sm font-medium rounded-lg ${filter === k ? 'bg-blue-600 text-white' : 'text-gray-600 hover:bg-gray-50'}`}>
              {label}
            </button>
          ))}
        </div>
      </div>

      <div className="flex flex-wrap gap-3">
        <label className="relative flex-1 min-w-[240px]">
          <span className="sr-only">Search</span>
          <svg className="w-4 h-4 text-gray-400 absolute left-3 top-1/2 -translate-y-1/2" fill="none" viewBox="0 0 24 24" stroke="currentColor" strokeWidth={2} aria-hidden="true">
            <path strokeLinecap="round" strokeLinejoin="round" d="M21 21l-6-6m2-5a7 7 0 11-14 0 7 7 0 0114 0z" />
          </svg>
          <input type="search" value={query} onChange={(e) => setQuery(e.target.value)}
            placeholder="Search tracking ID, order #, name, phone, address, city, reason, rider"
            className="w-full pl-9 pr-3 py-2.5 bg-white border border-gray-200 rounded-xl text-sm focus:outline-none focus:border-blue-500 focus:ring-2 focus:ring-blue-500/20" />
        </label>
        <label className="flex items-center gap-2 text-sm text-gray-600">
          Sort by
          <select value={sort} onChange={(e) => setSort(e.target.value)}
            className="px-3 py-2.5 bg-white border border-gray-200 rounded-xl text-sm focus:outline-none focus:border-blue-500">
            {SORTS.map(([k, label]) => <option key={k} value={k}>{label}</option>)}
          </select>
        </label>
      </div>
      {rows && query && (
        <p className="text-sm text-gray-500" aria-live="polite">
          {shown.length} match{shown.length === 1 ? '' : 'es'} for “{query}”
          <button onClick={() => setQuery('')} className="ml-2 text-blue-600 font-medium hover:underline">Clear</button>
        </p>
      )}

      {error && <div className="bg-red-50 text-red-700 px-4 py-3 rounded-xl text-sm">{error}</div>}
      {!rows && !error && [...Array(3)].map((_, i) => <div key={i} className="h-48 bg-white border border-gray-200 rounded-2xl animate-pulse" />)}
      {rows && shown.length === 0 && (
        <div className="bg-white rounded-2xl border border-gray-200 p-10 text-center text-gray-500">
          {query ? 'Nothing matches your search.' : filter === 'todo' && rows.length ? 'You have answered every failed attempt.' : 'No failed attempts right now.'}
        </div>
      )}
      {shown.map((a) => <AttemptCard key={a.tracking_id} a={a} getToken={getToken} onSaved={onSaved} />)}
    </div>
  );
}
