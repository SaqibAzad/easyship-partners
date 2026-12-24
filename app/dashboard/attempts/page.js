'use client';

// ============================================
// FAILED ATTEMPTS (/dashboard/attempts)
// ============================================
// Parcels the rider could not deliver, with what the rider actually did
// (calls, talk time, location) and a way to tell EasyShip what to do next.
// ============================================

import { useCallback, useEffect, useState } from 'react';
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
  const shown = filter === 'todo' ? todo : rows || [];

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

      {error && <div className="bg-red-50 text-red-700 px-4 py-3 rounded-xl text-sm">{error}</div>}
      {!rows && !error && [...Array(3)].map((_, i) => <div key={i} className="h-48 bg-white border border-gray-200 rounded-2xl animate-pulse" />)}
      {rows && shown.length === 0 && (
        <div className="bg-white rounded-2xl border border-gray-200 p-10 text-center text-gray-500">
          {filter === 'todo' && rows.length ? 'You have answered every failed attempt.' : 'No failed attempts right now.'}
        </div>
      )}
      {shown.map((a) => <AttemptCard key={a.tracking_id} a={a} getToken={getToken} onSaved={onSaved} />)}
    </div>
  );
}
