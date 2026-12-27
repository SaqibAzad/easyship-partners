'use client';

// ============================================
// REATTEMPT REQUESTS (/dashboard/requests)
// ============================================
// Every reattempt request / shipper advice the client sent, followed to the
// outcome: who at EasyShip saw it, each status since, calls made, and how it
// ended. Filter by outcome, download as a CSV.
// ============================================

import { useCallback, useEffect, useMemo, useState } from 'react';
import Link from 'next/link';
import { useAuth } from '@/contexts/AuthContext';
import { clientApi, formatWhen } from '@/lib/clientApi';
import { downloadCsv, todayStamp, csvDate } from '@/lib/csv';

const STATES = [
  { key: '', label: 'All' },
  { key: 'open', label: 'Working on it' },
  { key: 'delivered', label: 'Delivered' },
  { key: 'failed', label: 'Attempted again' },
  { key: 'returned', label: 'Returned' },
];

const PILL = {
  open: 'bg-blue-50 text-blue-800 border-blue-200',
  delivered: 'bg-emerald-50 text-emerald-800 border-emerald-200',
  failed: 'bg-amber-50 text-amber-800 border-amber-200',
  returned: 'bg-red-50 text-red-800 border-red-200',
  cancelled: 'bg-gray-50 text-gray-600 border-gray-200',
  replaced: 'bg-gray-50 text-gray-600 border-gray-200',
};

// Where an open request is: asked, seen, out with a rider, result.
const STAGES = [
  ['requested', 'Asked'],
  ['seen', 'Seen by EasyShip'],
  ['out_for_delivery', 'Out for delivery'],
  ['result', 'Result'],
];

function Tile({ label, value, sub, tone = 'text-gray-900' }) {
  return (
    <div className="bg-white rounded-2xl border border-gray-200 p-4">
      <p className="text-xs font-medium text-gray-500">{label}</p>
      <p className={`text-2xl font-bold tabular-nums mt-1 ${tone}`}>{value}</p>
      {sub && <p className="text-xs text-gray-500 mt-0.5">{sub}</p>}
    </div>
  );
}

function Progress({ r }) {
  const at = r.state === 'open' ? STAGES.findIndex(([k]) => k === r.stage) : 3;
  return (
    <ol className="flex items-center gap-1.5 text-[11px] font-medium" aria-label="Progress">
      {STAGES.map(([k, label], i) => (
        <li key={k} className="flex items-center gap-1.5">
          <span className={`inline-flex items-center gap-1 px-2 py-0.5 rounded-full border ${i <= at
            ? 'bg-slate-900 border-slate-900 text-white' : 'bg-white border-gray-200 text-gray-400'}`}>
            {i < at || (i === at && r.state !== 'open') ? '✓ ' : ''}{k === 'result' && r.state !== 'open' ? r.state_label : label}
          </span>
          {i < STAGES.length - 1 && <span className={`w-3 h-px ${i < at ? 'bg-slate-900' : 'bg-gray-200'}`} aria-hidden="true" />}
        </li>
      ))}
    </ol>
  );
}

function stepText(s) {
  if (s.kind !== 'status') return s.text;
  const who = s.by ? ` · ${s.by}` : '';
  if ((s.status || '').toLowerCase() === 'attempted') return `Attempted again: ${s.reason || 'no reason given'}${who}`;
  return `${s.status}${who}`;
}

function RequestCard({ r }) {
  const [open, setOpen] = useState(false);
  return (
    <article className="bg-white rounded-2xl border border-gray-200 p-4">
      <div className="flex flex-wrap items-start justify-between gap-3">
        <div className="min-w-0">
          <div className="flex flex-wrap items-baseline gap-x-2">
            <Link href={`/dashboard/parcels/${encodeURIComponent(r.tracking_id)}`}
              className="font-mono text-sm font-semibold text-blue-600 hover:underline">{r.tracking_id}</Link>
            {r.order_ref && <span className="text-xs text-gray-500">#{r.order_ref}</span>}
          </div>
          <p className="mt-1 font-semibold text-gray-900">{r.customer_name || 'Customer'}
            <span className="font-normal text-gray-500 text-sm">{r.city ? ` · ${r.city}` : ''}</span></p>
          <p className="text-sm text-gray-700 mt-1">
            You asked: <strong>{r.label}</strong> <span className="text-gray-500">· {formatWhen(r.created_at)}</span>
          </p>
          {r.phone && <p className="text-sm text-gray-600">New phone: <span className="tabular-nums">{r.phone}</span></p>}
          {r.address && <p className="text-sm text-gray-600">New address: {r.address}</p>}
          {r.note && <p className="text-sm text-gray-600 italic">“{r.note}”</p>}
        </div>
        <span className={`shrink-0 text-xs font-semibold border px-2.5 py-1 rounded-lg ${PILL[r.state] || PILL.cancelled}`}>
          {r.state_label}
        </span>
      </div>

      {r.state !== 'replaced' && r.state !== 'cancelled' && <div className="mt-3 overflow-x-auto"><Progress r={r} /></div>}

      <div className="mt-3 flex flex-wrap items-center gap-x-4 gap-y-1 text-xs text-gray-600">
        <span>{r.calls.placed ? `${r.calls.placed} call${r.calls.placed > 1 ? 's' : ''} to the customer${r.calls.answered ? ` · ${r.calls.answered} answered` : ''}` : 'No calls yet'}</span>
        {r.rider_seen && <span>Rider saw it {formatWhen(r.rider_seen.at)}</span>}
        <button onClick={() => setOpen((o) => !o)} aria-expanded={open} className="text-blue-600 font-medium hover:underline">
          {open ? 'Hide what happened' : `What happened (${r.steps.length})`}
        </button>
      </div>
      {open && (
        <ol className="mt-3 border-l-2 border-gray-100 pl-4 space-y-2">
          {r.steps.map((s, i) => (
            <li key={i} className="relative text-sm">
              <span className="absolute -left-[21px] top-1.5 w-2.5 h-2.5 rounded-full bg-gray-300 ring-2 ring-white" aria-hidden="true" />
              <span className="text-gray-900">{stepText(s)}</span>
              <span className="text-gray-500 text-xs ml-2">{formatWhen(s.at)}</span>
              {s.kind === 'status' && s.located && <span className="ml-2 text-[11px] text-emerald-700">location recorded</span>}
            </li>
          ))}
        </ol>
      )}
    </article>
  );
}

export default function RequestsPage() {
  const { getToken } = useAuth();
  const [data, setData] = useState(null);
  const [error, setError] = useState(null);
  const [state, setState] = useState('');
  const [query, setQuery] = useState('');

  const load = useCallback(async () => {
    try {
      setData(await clientApi(getToken, 'requests'));
      setError(null);
    } catch (err) {
      setError(err.message);
    }
  }, [getToken]);

  useEffect(() => {
    load();
    const t = setInterval(load, 60000);
    return () => clearInterval(t);
  }, [load]);

  const words = query.toLowerCase().split(/\s+/).filter(Boolean);
  const shown = useMemo(() => (data?.requests || []).filter((r) => (!state || r.state === state)
    && words.every((w) => [r.tracking_id, r.order_ref, r.customer_name, r.customer_phone, r.city, r.label, r.note]
      .filter(Boolean).join(' ').toLowerCase().includes(w))),
  // eslint-disable-next-line react-hooks/exhaustive-deps
  [data, state, query]);

  const s = data?.summary;
  const count = (k) => (k ? s?.[k] || 0 : s?.total || 0);

  const exportCsv = () => {
    const rows = [['Tracking ID', 'Order #', 'Customer', 'Phone', 'City', 'Asked', 'Asked at', 'New phone', 'New address',
      'Note', 'Outcome', 'Outcome at', 'Rider saw it', 'Hub saw it', 'Calls made', 'Calls answered', 'Parcel now']];
    for (const r of shown) {
      rows.push([r.tracking_id, r.order_ref || '', r.customer_name || '', r.customer_phone || '', r.city || '', r.label,
        csvDate(r.created_at), r.phone || '', r.address || '', r.note || '', r.state_label, csvDate(r.done_at),
        csvDate(r.rider_seen?.at), csvDate(r.hub_seen?.at), r.calls.placed, r.calls.answered, r.parcel_now || '']);
    }
    downloadCsv(rows, `easyship-reattempt-requests${state ? `-${state}` : ''}-${todayStamp()}.csv`);
  };

  return (
    <div className="space-y-5">
      <div className="flex flex-wrap items-end justify-between gap-4">
        <div>
          <h1 className="text-2xl font-bold text-gray-900">Reattempt requests</h1>
          <p className="text-gray-500 text-sm max-w-2xl">
            What you asked EasyShip to do with undelivered parcels, and what happened next. A request goes straight to the rider
            who has the parcel; otherwise to the hub, and whoever handles the parcel next sees it.
          </p>
        </div>
        <div className="flex gap-2">
          <Link href="/dashboard/attempts" className="px-4 py-2.5 bg-blue-600 text-white text-sm font-semibold rounded-xl hover:bg-blue-700">
            New request
          </Link>
          <button onClick={exportCsv} disabled={!shown.length}
            className="px-4 py-2.5 bg-white border border-gray-200 text-gray-800 text-sm font-medium rounded-xl hover:bg-gray-50 inline-flex items-center gap-2 disabled:opacity-50 disabled:cursor-not-allowed">
            <svg className="w-4 h-4" fill="none" viewBox="0 0 24 24" stroke="currentColor" strokeWidth={2} aria-hidden="true">
              <path strokeLinecap="round" strokeLinejoin="round" d="M4 16v1a3 3 0 003 3h10a3 3 0 003-3v-1m-4-4l-4 4m0 0l-4-4m4 4V4" />
            </svg>
            Download CSV
          </button>
        </div>
      </div>

      {error && <div className="bg-red-50 text-red-700 px-4 py-3 rounded-xl text-sm">{error}</div>}

      {s && (
        <div className="grid grid-cols-2 md:grid-cols-5 gap-3">
          <Tile label="Requests sent" value={s.total} />
          <Tile label="Working on it" value={s.open} tone="text-blue-700" />
          <Tile label="Delivered after your request" value={s.delivered} tone="text-emerald-700"
            sub={s.delivered_rate != null ? `${s.delivered_rate}% of finished requests` : 'none finished yet'} />
          <Tile label="Attempted again" value={s.failed} tone="text-amber-700" />
          <Tile label="Returned" value={s.returned} tone="text-red-700" />
        </div>
      )}

      <div className="flex flex-wrap items-center gap-3">
        <div className="flex flex-wrap gap-2" role="group" aria-label="Outcome">
          {STATES.map((x) => (
            <button key={x.key || 'all'} onClick={() => setState(x.key)} aria-pressed={state === x.key}
              className={`px-3 py-1.5 text-sm rounded-full border transition-colors ${state === x.key
                ? 'bg-slate-900 border-slate-900 text-white' : 'bg-white border-gray-200 text-gray-700 hover:border-gray-400'}`}>
              {x.label} <span className={`tabular-nums ${state === x.key ? 'text-white/70' : 'text-gray-400'}`}>{count(x.key)}</span>
            </button>
          ))}
        </div>
        <label className="relative flex-1 min-w-[220px]">
          <span className="sr-only">Search</span>
          <input type="search" value={query} onChange={(e) => setQuery(e.target.value)} placeholder="Search tracking ID, order #, customer, phone"
            className="w-full px-3 py-2 bg-white border border-gray-200 rounded-xl text-sm focus:outline-none focus:border-blue-500 focus:ring-2 focus:ring-blue-500/20" />
        </label>
      </div>

      {!data && !error && [...Array(3)].map((_, i) => <div key={i} className="h-32 bg-white border border-gray-200 rounded-2xl animate-pulse" />)}
      {data && shown.length === 0 && (
        <div className="bg-white rounded-2xl border border-gray-200 p-10 text-center text-gray-500">
          {data.requests.length === 0
            ? <>No requests yet. Ask for a reattempt from <Link href="/dashboard/attempts" className="text-blue-600 hover:underline">Failed attempts</Link> or any parcel&apos;s page.</>
            : 'Nothing matches.'}
        </div>
      )}
      <div className="space-y-3">
        {shown.map((r) => <RequestCard key={r.id} r={r} />)}
      </div>
    </div>
  );
}
