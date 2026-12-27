'use client';

// ============================================
// FAILED ATTEMPTS (/dashboard/attempts)
// ============================================
// Parcels the rider could not deliver. Each card: the parcel and customer,
// what happened (reason, rider, call and location proof), and the client's
// answer. Filter by reason and customer, search, sort (best customers first
// to save the orders most likely to be accepted), download as a CSV.
// ============================================

import { useCallback, useEffect, useMemo, useState } from 'react';
import Link from 'next/link';
import { useAuth } from '@/contexts/AuthContext';
import { clientApi, formatWhen, rupees } from '@/lib/clientApi';
import TrustBadge, { CHECK_LEVELS, levelOf, rankOf, levelName, shortLabel } from '@/components/TrustBadge';
import { downloadCsv, todayStamp, csvDate } from '@/lib/csv';
import InstructionForm from '@/components/InstructionForm';
import EditCustomer from '@/components/EditCustomer';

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
  ['customer_best', 'Best customers first'],
  ['customer_risky', 'Riskiest customers first'],
  ['attempt_asc', 'Oldest attempt first'],
  ['booked_desc', 'Newest booking first'],
  ['booked_asc', 'Oldest booking first'],
  ['value_desc', 'Highest order value'],
  ['value_asc', 'Lowest order value'],
  ['attempts_desc', 'Most attempts'],
];

const time = (v) => (v ? new Date(v).getTime() : 0);
const riskRank = (t) => (rankOf(t) === 6 ? -1 : rankOf(t));

function sortRows(rows, key) {
  const by = {
    attempt_desc: (a, b) => time(b.last_attempt?.at) - time(a.last_attempt?.at),
    attempt_asc: (a, b) => time(a.last_attempt?.at) - time(b.last_attempt?.at),
    booked_desc: (a, b) => time(b.booked_at) - time(a.booked_at),
    booked_asc: (a, b) => time(a.booked_at) - time(b.booked_at),
    value_desc: (a, b) => b.cod - a.cod,
    value_asc: (a, b) => a.cod - b.cod,
    attempts_desc: (a, b) => b.attempts - a.attempts || time(b.last_attempt?.at) - time(a.last_attempt?.at),
    customer_best: (a, b) => rankOf(a.trust) - rankOf(b.trust) || time(b.last_attempt?.at) - time(a.last_attempt?.at),
    // Riskiest first; parcels without a check go last.
    customer_risky: (a, b) => riskRank(b.trust) - riskRank(a.trust) || time(b.last_attempt?.at) - time(a.last_attempt?.at),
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

const ICON = {
  phone: 'M3 5a2 2 0 012-2h2.3a1 1 0 01.95.68l1.1 3.3a1 1 0 01-.5 1.2l-1.6.8a11 11 0 005.3 5.3l.8-1.6a1 1 0 011.2-.5l3.3 1.1a1 1 0 01.68.95V19a2 2 0 01-2 2h-1C9.7 21 3 14.3 3 6V5z',
  pin: 'M12 21s-7-6.2-7-11a7 7 0 1114 0c0 4.8-7 11-7 11zm0-8.5a2.5 2.5 0 100-5 2.5 2.5 0 000 5z',
  mic: 'M12 15a3 3 0 003-3V6a3 3 0 10-6 0v6a3 3 0 003 3zm6-3a6 6 0 01-12 0m6 6v3',
  info: 'M12 8h.01M11 12h1v4h1m-1 5a9 9 0 110-18 9 9 0 010 18z',
};

function badgeIcon(text) {
  const t = text.toLowerCase();
  if (t.includes('recorded') && t.includes('call')) return ICON.mic;
  if (t.includes('location') || t.includes('gps')) return ICON.pin;
  if (t.includes('call') || t.includes('answer') || t.includes('spoke')) return ICON.phone;
  return ICON.info;
}

// Proof that is missing is not shown (riders are still starting to log calls
// and location); only what was recorded: calls, location, recordings.
const MISSING = new Set(['No call made', "Rider's location was off", 'Location not recorded']);

function Proof({ a }) {
  const last = a.last_attempt;
  const badges = a.badges.filter((b) => !MISSING.has(b.text));
  if (!badges.length) return null;
  return (
    <div className="flex flex-wrap gap-1.5">
      {badges.map((b) => {
        const text = b.text === 'Spoke to customer' && a.calls.talk_seconds ? `Spoke to customer · ${talk(a.calls.talk_seconds)}` : b.text;
        const cls = `inline-flex items-center gap-1 text-xs font-medium border px-2 py-1 rounded-lg ${BADGE[b.tone] || BADGE.neutral}`;
        const inner = (
          <>
            <svg className="w-3.5 h-3.5 shrink-0" fill="none" viewBox="0 0 24 24" stroke="currentColor" strokeWidth={2} aria-hidden="true">
              <path strokeLinecap="round" strokeLinejoin="round" d={badgeIcon(b.text)} />
            </svg>
            {text}
          </>
        );
        return b.text === 'Location recorded' && last?.location ? (
          <a key={b.text} href={last.location.maps_url} target="_blank" rel="noreferrer" className={`${cls} hover:underline`}
            title="Open where the rider was in Google Maps">
            {inner} · map
          </a>
        ) : (
          <span key={b.text} className={cls}>{inner}</span>
        );
      })}
    </div>
  );
}

// Where the parcel is now: it stays on this page after the attempt until it is delivered.
const NOW = {
  attempted: { text: 'Waiting for the next try', cls: 'text-amber-800 bg-amber-50 border-amber-200' },
  out_for_delivery: { text: 'Out for delivery again', cls: 'text-blue-800 bg-blue-50 border-blue-200' },
  in_transit: { text: 'Back at the hub', cls: 'text-gray-700 bg-gray-50 border-gray-200' },
  returning: { text: 'On its way back to you', cls: 'text-rose-800 bg-rose-50 border-rose-200' },
  returned: { text: 'Returned to you', cls: 'text-rose-800 bg-rose-50 border-rose-200' },
  cancelled: { text: 'Cancelled', cls: 'text-gray-700 bg-gray-100 border-gray-200' },
};

function NowChip({ a }) {
  const n = NOW[a.stage];
  if (!n) return null;
  return (
    <span className={`text-[11px] font-semibold border px-1.5 py-0.5 rounded-md ${n.cls}`} title={`Status now: ${a.status}`}>
      Now: {n.text}
    </span>
  );
}

function AttemptCard({ a, getToken, onSaved }) {
  const [open, setOpen] = useState(false);
  const [editing, setEditing] = useState(false);
  const last = a.last_attempt;
  const fullAddress = [a.address, a.city].filter(Boolean).join(', ');
  return (
    <article className="bg-white rounded-2xl border border-gray-200">
      <div className="grid gap-4 p-4 lg:grid-cols-[minmax(0,1.1fr)_minmax(0,1.2fr)_auto] lg:items-start">
        {/* The parcel and customer */}
        <div className="min-w-0">
          <div className="flex flex-wrap items-baseline gap-x-2">
            <Link href={`/dashboard/parcels/${encodeURIComponent(a.tracking_id)}`}
              className="font-mono text-sm font-semibold text-blue-600 hover:underline" title="Full parcel page with delivery proof">
              {a.tracking_id}
            </Link>
            {a.order_ref && <span className="text-xs text-gray-500">#{a.order_ref}</span>}
          </div>
          <p className="mt-1.5 font-semibold text-gray-900 truncate">{a.customer_name || 'Customer'}</p>
          <p className="text-sm text-gray-600 tabular-nums">{a.customer_phone}</p>
          <p className="text-sm text-gray-500 truncate" title={fullAddress}>{a.city ? `${a.city} · ` : ''}{a.address}</p>
          <div className="mt-2 flex flex-wrap items-center gap-2">
            <span className="text-sm font-bold text-gray-900 tabular-nums">{a.cod ? rupees(a.cod) : 'Prepaid'}</span>
            <TrustBadge trust={a.trust} />
          </div>
          {a.can_request !== false && !editing && (
            <button onClick={() => { setEditing(true); setOpen(false); }}
              className="mt-2 inline-flex items-center gap-1.5 text-sm font-semibold text-blue-600 hover:text-blue-800">
              <svg className="w-4 h-4" fill="none" viewBox="0 0 24 24" stroke="currentColor" strokeWidth={2} aria-hidden="true">
                <path strokeLinecap="round" strokeLinejoin="round" d="M15.2 5.2l3.6 3.6M4 20h4L18.8 9.2a2.5 2.5 0 00-3.6-3.6L4 16v4z" />
              </svg>
              Edit customer details
            </button>
          )}
        </div>

        {/* What happened */}
        <div className="min-w-0 lg:border-l lg:border-gray-100 lg:pl-4">
          {last ? (
            <>
              <div className="flex flex-wrap items-center gap-2">
                <span className="font-semibold text-gray-900">{last.reason}</span>
                <span className="text-[11px] font-semibold text-rose-700 bg-rose-50 px-1.5 py-0.5 rounded-md">
                  {a.attempts > 1 ? `${a.attempts} attempts` : '1st attempt'}
                </span>
                <NowChip a={a} />
              </div>
              <p className="text-xs text-gray-500 mt-0.5">
                {formatWhen(last.at)}{last.rider_name ? ` · ${last.rider_name}` : ''}
                {a.booked_at ? ` · booked ${formatWhen(a.booked_at)}` : ''}
              </p>
              <div className="mt-2.5"><Proof a={a} /></div>
            </>
          ) : (
            <p className="text-sm text-gray-500">No attempt details.</p>
          )}
        </div>

        {/* Your answer */}
        <div className="lg:w-56 lg:border-l lg:border-gray-100 lg:pl-4">
          {a.instruction ? (
            <div className="rounded-xl bg-blue-50 border border-blue-100 px-3 py-2">
              <p className="text-[11px] font-semibold text-blue-700 uppercase tracking-wide">You asked</p>
              <p className="text-sm font-semibold text-blue-900">{a.instruction.label}</p>
              {a.instruction.note && <p className="text-xs text-blue-800 mt-0.5">“{a.instruction.note}”</p>}
              <div className="flex items-center justify-between mt-1">
                <span className="text-[11px] text-blue-700">{formatWhen(a.instruction.created_at)}</span>
                {!open && a.can_request !== false && <button onClick={() => setOpen(true)} className="text-xs font-semibold text-blue-700 hover:underline">Change</button>}
              </div>
            </div>
          ) : a.can_request === false ? (
            <div className="rounded-xl bg-gray-50 border border-gray-200 px-3 py-2">
              <p className="text-sm font-semibold text-gray-700">Can't be reattempted</p>
              <p className="text-xs text-gray-500 mt-0.5">{NOW[a.stage]?.text || a.status}. Reattempts are only possible before a parcel is sent back.</p>
            </div>
          ) : (
            !open && (
              <button onClick={() => { setOpen(true); setEditing(false); }}
                className="w-full px-4 py-2.5 bg-blue-600 text-white text-sm font-semibold rounded-xl hover:bg-blue-700">
                Tell EasyShip what to do
              </button>
            )
          )}
          <Link href={`/dashboard/parcels/${encodeURIComponent(a.tracking_id)}`}
            className="block mt-2 text-xs text-center text-gray-500 hover:text-blue-600 hover:underline">
            Full proof and history →
          </Link>
        </div>
      </div>
      {editing && (
        <div className="border-t border-gray-100 p-4 bg-gray-50/60 rounded-b-2xl">
          <EditCustomer
            trackingId={a.tracking_id}
            getToken={getToken}
            customer={{ name: a.customer_name, phone: a.customer_phone, alt_phone: a.alt_phone, address: a.address, area: a.area }}
            onCancel={() => setEditing(false)}
            onDone={(saved, c) => { setEditing(false); onSaved(a.tracking_id, saved, c); }}
          />
        </div>
      )}
      {open && (
        <div className="border-t border-gray-100 p-4 bg-gray-50/60 rounded-b-2xl">
          <InstructionForm
            onEditDetails={() => { setOpen(false); setEditing(true); }}
            trackingId={a.tracking_id}
            getToken={getToken}
            current={a.instruction}
            trust={a.trust}
            onCancel={() => setOpen(false)}
            onDone={(saved) => { setOpen(false); onSaved(a.tracking_id, saved); }}
          />
        </div>
      )}
    </article>
  );
}

const CLOSED_LIMIT = 500;

export default function AttemptsPage() {
  const { getToken } = useAuth();
  const [rows, setRows] = useState(null);       // a reattempt can still be asked for
  const [closed, setClosed] = useState(null);   // going back, returned or cancelled: loaded when opened
  const [summary, setSummary] = useState(null);
  const [error, setError] = useState(null);
  const [filter, setFilter] = useState('todo');
  const [query, setQuery] = useState('');
  const [sort, setSort] = useState('attempt_desc');
  const [reason, setReason] = useState('');
  const [level, setLevel] = useState('');

  const load = useCallback(async () => {
    try {
      const [open, sum] = await Promise.all([
        clientApi(getToken, 'attempts?view=open'),
        clientApi(getToken, 'attempts/summary').catch(() => null),
      ]);
      setRows(open);
      setSummary(sum);
      setError(null);
    } catch (err) {
      setError(err.message);
    }
  }, [getToken]);

  useEffect(() => { load(); }, [load]);

  useEffect(() => {
    if (filter !== 'closed' || closed) return;
    clientApi(getToken, `attempts?view=closed&limit=${CLOSED_LIMIT}`)
      .then(setClosed)
      .catch((err) => { setClosed([]); setError(err.message); });
  }, [filter, closed, getToken]);

  const onSaved = (tid, saved, c) => setRows((rs) => rs.map((r) => (r.tracking_id !== tid ? r : {
    ...r, instruction: saved,
    ...(c ? { customer_name: c.name, customer_phone: c.phone, alt_phone: c.alt_phone, address: c.address, area: c.area } : {}),
  })));

  const todo = (rows || []).filter((r) => !r.instruction);
  const words = query.toLowerCase().split(/\s+/).filter(Boolean);
  const base = filter === 'todo' ? todo : filter === 'closed' ? closed || [] : rows || [];
  const closedCount = summary?.closed ?? closed?.length;
  const reasons = useMemo(() => {
    const c = {};
    for (const r of base) {
      const k = r.last_attempt?.reason || 'No reason given';
      c[k] = (c[k] || 0) + 1;
    }
    return Object.entries(c).sort((x, y) => y[1] - x[1]);
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [rows, closed, filter]);
  const levels = useMemo(() => {
    const c = {};
    for (const r of base) {
      const k = levelOf(r.trust);
      if (k) c[k] = (c[k] || 0) + 1;
    }
    return c;
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [rows, closed, filter]);
  const shown = useMemo(
    () => sortRows(base.filter((r) => (!reason || (r.last_attempt?.reason || 'No reason given') === reason)
      && (!level || levelOf(r.trust) === level) && matches(r, words)), sort),
    // eslint-disable-next-line react-hooks/exhaustive-deps
    [rows, closed, filter, query, sort, reason, level],
  );

  const exportCsv = () => {
    const out = [[
      'Tracking ID', 'Order #', 'Status now', 'Customer', 'Phone', 'City', 'Address', 'COD (Rs)', 'Booked', 'Attempts',
      'Last attempt reason', 'Last attempt at', 'Rider', 'Calls made', 'Calls answered', 'Talk time (s)',
      'Location recorded', 'Customer group', 'Customer check', 'Your instruction', 'Instruction note',
    ]];
    for (const a of shown) {
      const last = a.last_attempt;
      out.push([
        a.tracking_id, a.order_ref || '', a.status || '', a.customer_name || '', a.customer_phone || '', a.city || '', a.address || '',
        a.cod, csvDate(a.booked_at), a.attempts, last?.reason || '', csvDate(last?.at), last?.rider_name || '',
        a.calls.placed, a.calls.answered, a.calls.talk_seconds, last?.location ? 'Yes' : 'No',
        levelName(levelOf(a.trust)), shortLabel(a.trust), a.instruction?.label || '', a.instruction?.note || '',
      ]);
    }
    downloadCsv(out, `easyship-failed-delivery-attempts${filter === 'closed' ? '-sent-back' : ''}${level ? `-${level}` : ''}-${todayStamp()}.csv`);
  };

  return (
    <div className="space-y-5">
      <div className="flex flex-wrap items-end justify-between gap-4">
        <div>
          <h1 className="text-2xl font-bold text-gray-900">Failed delivery attempts</h1>
          <p className="text-gray-500 text-sm">Orders that couldn't be delivered stay here until they are delivered. To do: orders waiting for your answer. All open: every order you can still ask us to try again. Sent back: orders on their way back or returned.</p>
        </div>
        <div className="inline-flex bg-white border border-gray-200 rounded-xl p-1" role="group" aria-label="Show">
          {[
            ['todo', `To do (${todo.length})`],
            ['all', `All open (${rows?.length || 0})`],
            ['closed', `Sent back${closedCount != null ? ` (${closedCount})` : ''}`],
          ].map(([k, label]) => (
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
        <button onClick={exportCsv} disabled={!shown.length}
          className="px-4 py-2.5 bg-white border border-gray-200 text-gray-800 text-sm font-medium rounded-xl hover:bg-gray-50 inline-flex items-center gap-2 disabled:opacity-50 disabled:cursor-not-allowed"
          title="Download the attempts shown below">
          <svg className="w-4 h-4" fill="none" viewBox="0 0 24 24" stroke="currentColor" strokeWidth={2} aria-hidden="true">
            <path strokeLinecap="round" strokeLinejoin="round" d="M4 16v1a3 3 0 003 3h10a3 3 0 003-3v-1m-4-4l-4 4m0 0l-4-4m4 4V4" />
          </svg>
          Download CSV
        </button>
        <label className="flex items-center gap-2 text-sm text-gray-600">
          Sort by
          <select value={sort} onChange={(e) => setSort(e.target.value)}
            className="px-3 py-2.5 bg-white border border-gray-200 rounded-xl text-sm focus:outline-none focus:border-blue-500">
            {SORTS.map(([k, label]) => <option key={k} value={k}>{label}</option>)}
          </select>
        </label>
      </div>
      {Object.keys(levels).length > 0 && (
        <div className="flex flex-wrap items-center gap-2" role="group" aria-label="Customer">
          <span className="text-xs font-semibold text-gray-500 uppercase tracking-wide mr-1">Customer</span>
          {[{ key: '', label: 'All customers' }, ...CHECK_LEVELS.filter((l) => levels[l.key])].map((l) => {
            const on = level === l.key;
            const n = l.key ? levels[l.key] : base.length;
            return (
              <button key={l.key || 'all'} onClick={() => setLevel(l.key)} aria-pressed={on} title={l.hint || ''}
                className={`inline-flex items-center gap-1.5 px-3 py-1.5 text-sm rounded-full border transition-colors ${on
                  ? 'bg-slate-900 border-slate-900 text-white' : 'bg-white border-gray-200 text-gray-700 hover:border-gray-400'}`}>
                {l.dot && <span className={`w-2 h-2 rounded-full ${l.dot}`} aria-hidden="true" />}
                {l.label} <span className={`tabular-nums ${on ? 'text-white/70' : 'text-gray-400'}`}>{n}</span>
              </button>
            );
          })}
        </div>
      )}
      {reasons.length > 1 && (
        <div className="flex flex-wrap gap-2" role="group" aria-label="Reason">
          {[['', 'All reasons', base.length], ...reasons.map(([k, n]) => [k, k, n])].map(([k, label, n]) => (
            <button key={k || 'all'} onClick={() => setReason(k)} aria-pressed={reason === k}
              className={`px-3 py-1.5 text-sm rounded-full border transition-colors ${reason === k
                ? 'bg-slate-900 border-slate-900 text-white' : 'bg-white border-gray-200 text-gray-700 hover:border-gray-400'}`}>
              {label} <span className={`tabular-nums ${reason === k ? 'text-white/70' : 'text-gray-400'}`}>{n}</span>
            </button>
          ))}
        </div>
      )}
      {rows && query && (
        <p className="text-sm text-gray-500" aria-live="polite">
          {shown.length} match{shown.length === 1 ? '' : 'es'} for “{query}”
          <button onClick={() => setQuery('')} className="ml-2 text-blue-600 font-medium hover:underline">Clear</button>
        </p>
      )}

      {error && <div className="bg-red-50 text-red-700 px-4 py-3 rounded-xl text-sm">{error}</div>}
      {(filter === 'closed' ? !closed : !rows) && !error && [...Array(3)].map((_, i) => <div key={i} className="h-48 bg-white border border-gray-200 rounded-2xl animate-pulse" />)}
      {(filter === 'closed' ? closed : rows) && shown.length === 0 && (
        <div className="bg-white rounded-2xl border border-gray-200 p-10 text-center text-gray-500">
          {query || reason || level ? 'Nothing matches.'
            : filter === 'closed' ? 'No failed-attempt parcels have been sent back.'
            : filter === 'todo' && rows.length ? 'You have answered every failed attempt.' : 'No failed attempts right now.'}
        </div>
      )}
      {filter === 'closed' && closed?.length >= CLOSED_LIMIT && (
        <p className="text-xs text-gray-500">Showing the newest {CLOSED_LIMIT}. Find older ones on the Orders page.</p>
      )}
      <div className="space-y-3">
        {shown.map((a) => <AttemptCard key={a.tracking_id} a={a} getToken={getToken} onSaved={onSaved} />)}
      </div>
    </div>
  );
}
