'use client';

// ============================================
// DELIVERY PROOF and TRACKING HISTORY
// ============================================
// Two separate views of one parcel, from the same data:
// - DeliveryProof: each delivery try (out for delivery -> delivered or
//   attempted), with where the rider was and the calls made in that run.
// - TrackingHistory: every status update, plain, no maps or calls.
// useProof() loads the data once (refreshing every 20 seconds) for pages
// that show both; <DeliveryProof trackingId=…> loads it on its own.
// ============================================

import { useCallback, useEffect, useRef, useState } from 'react';

const REFRESH_MS = 20000;

function formatTime(value) {
  if (!value) return '';
  try {
    return new Date(value).toLocaleString('en-PK', {
      day: 'numeric', month: 'short', hour: '2-digit', minute: '2-digit',
    });
  } catch {
    return value;
  }
}

function formatDuration(seconds) {
  if (seconds == null) return '';
  const m = Math.floor(seconds / 60);
  const s = String(seconds % 60).padStart(2, '0');
  return `${m}:${s}`;
}

const NO_LOCATION = {
  off: 'Location was off',
  denied: 'Location not allowed',
  timeout: 'Location not found in time',
  unavailable: 'Location unavailable',
};

const norm = (status) => (status || '').trim().toLowerCase();
const DELIVERED = ['delivered', 'settled', 'confirming delivery'];
const RETURNED = ['returned', 'returned to supplier', 'out for return'];

function LocationBlock({ location, note }) {
  if (!location) {
    if (!note) return null;
    return (
      <span className="inline-flex items-center gap-1 text-xs font-medium text-amber-700 bg-amber-50 px-2 py-1 rounded-lg">
        {NO_LOCATION[note] || 'No location'}
      </span>
    );
  }
  const { lat, lng, accuracy_m: accuracy, mocked, maps_url: mapsUrl } = location;
  return (
    <div className="mt-2">
      <div className="rounded-xl overflow-hidden border border-gray-200 max-w-md">
        <iframe
          title={`Rider location ${lat},${lng}`}
          src={`https://maps.google.com/maps?q=${lat},${lng}&z=16&output=embed`}
          className="w-full h-40"
          loading="lazy"
          referrerPolicy="no-referrer-when-downgrade"
        />
      </div>
      <div className="flex flex-wrap items-center gap-2 mt-1.5 text-xs">
        <a href={mapsUrl} target="_blank" rel="noreferrer" className="text-blue-600 font-medium hover:underline">
          Open in Google Maps
        </a>
        {accuracy != null && <span className="text-gray-500">± {Math.round(accuracy)} m</span>}
        {mocked && (
          <span className="font-semibold text-red-700 bg-red-50 px-2 py-0.5 rounded-lg">
            Fake GPS app detected
          </span>
        )}
      </div>
    </div>
  );
}

function OutcomeBadge({ call }) {
  const map = {
    answered: ['Answered', 'bg-green-50 text-green-700'],
    no_answer: ['Not answered', 'bg-red-50 text-red-700'],
    not_placed: ['Call not placed', 'bg-gray-100 text-gray-600'],
  };
  const [label, cls] = map[call.outcome] || [call.ended_at ? 'Call ended' : 'Calling…', 'bg-blue-50 text-blue-700'];
  return <span className={`text-xs font-semibold px-2 py-1 rounded-lg ${cls}`}>{label}</span>;
}

function Recording({ call, getToken }) {
  const [url, setUrl] = useState(null);
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState(null);
  const rec = call.recording;

  useEffect(() => () => url && URL.revokeObjectURL(url), [url]);

  const load = async () => {
    setLoading(true);
    setError(null);
    try {
      const token = await getToken();
      const res = await fetch(`/api/recording?ref=${call.ref}`, { headers: { Authorization: `Bearer ${token}` } });
      if (!res.ok) {
        const data = await res.json().catch(() => ({}));
        throw new Error(data.error || 'Recording not available');
      }
      setUrl(URL.createObjectURL(await res.blob()));
    } catch (e) {
      setError(e.message);
    }
    setLoading(false);
  };

  if (rec.state === 'deleted') {
    return <p className="text-xs text-gray-400 mt-2">Recording deleted after 90 days</p>;
  }
  if (rec.state === 'pending') {
    if (call.outcome === 'no_answer' || call.outcome === 'not_placed') return null;
    return <p className="text-xs text-gray-400 mt-2">No recording yet. It uploads when the rider is online.</p>;
  }
  return (
    <div className="mt-2">
      {url ? (
        <audio controls autoPlay src={url} className="w-full max-w-md" />
      ) : (
        <button
          type="button"
          onClick={load}
          disabled={loading}
          className="inline-flex items-center gap-2 px-3 py-2 text-sm font-semibold text-white bg-violet-600
                     rounded-xl hover:bg-violet-700 disabled:bg-gray-400"
        >
          {loading ? (
            <span className="w-4 h-4 border-2 border-white/30 border-t-white rounded-full animate-spin" />
          ) : (
            <svg className="w-4 h-4" viewBox="0 0 24 24" fill="currentColor"><path d="M8 5v14l11-7z" /></svg>
          )}
          Play recording
        </button>
      )}
      {rec.source === 'dialer' && <span className="ml-2 text-xs text-gray-400">Phone&apos;s own recorder</span>}
      {error && <p className="text-xs text-red-600 mt-1">{error}</p>}
    </div>
  );
}

export function useProof(trackingId, getToken) {
  const [proof, setProof] = useState(null);
  const [error, setError] = useState(null);
  const [updatedAt, setUpdatedAt] = useState(null);
  const timer = useRef(null);

  const load = useCallback(async () => {
    if (!trackingId) return;
    try {
      const token = await getToken();
      const res = await fetch(`/api/proof?id=${encodeURIComponent(trackingId)}`, {
        headers: { Authorization: `Bearer ${token}` },
      });
      const data = await res.json();
      if (res.ok) {
        setProof(data);
        setError(null);
        setUpdatedAt(new Date());
      } else if (res.status === 404) {
        setProof(null);
        setError('hidden');
      } else {
        setError(data.error || data.detail || 'Could not load delivery proof');
      }
    } catch (e) {
      setError(e.message);
    }
  }, [trackingId, getToken]);

  useEffect(() => {
    setProof(null);
    setError(null);
    load();
    timer.current = setInterval(load, REFRESH_MS);
    return () => clearInterval(timer.current);
  }, [load]);

  return { proof, error, updatedAt };
}

// Splits the activity into delivery runs, oldest first. A run starts at
// Out For Delivery and ends when it is marked Delivered, Attempted or Returned;
// calls belong to the run they were made in.
function deliveryRuns(proof) {
  const items = [
    ...proof.events.map((e) => ({ kind: 'status', at: e.at, data: e })),
    ...proof.calls.map((c) => ({ kind: 'call', at: c.dialed_at, data: c })),
  ].sort((a, b) => new Date(a.at) - new Date(b.at));
  const runs = [];
  let run = { started: null, calls: [], outcome: null };
  for (const it of items) {
    if (it.kind === 'call') {
      run.calls.push(it.data);
      continue;
    }
    const s = norm(it.data.status);
    if (s === 'out for delivery') {
      if (run.calls.length) runs.push(run); // calls with no outcome before a new run
      run = { started: it.data, calls: [], outcome: null };
    } else if (s === 'attempted' || DELIVERED.includes(s) || RETURNED.includes(s)) {
      run.outcome = it.data;
      runs.push(run);
      run = { started: null, calls: [], outcome: null };
    }
  }
  const outNow = norm(proof.status) === 'out for delivery';
  if (run.calls.length || (run.started && outNow)) runs.push({ ...run, current: outNow });
  let n = 0;
  for (const r of runs) {
    if (r.outcome && norm(r.outcome.status) === 'attempted') r.attempt = ++n;
  }
  return runs;
}

function CallRow({ call, getToken }) {
  return (
    <div className="py-2.5 border-t border-gray-100 first:border-0">
      <div className="flex flex-wrap items-center gap-2 text-sm">
        <svg className="w-4 h-4 text-blue-600 shrink-0" viewBox="0 0 24 24" fill="currentColor" aria-hidden="true">
          <path d="M6.6 10.8a15.1 15.1 0 006.6 6.6l2.2-2.2c.3-.3.7-.4 1-.2 1.1.4 2.3.6 3.6.6.6 0 1 .4 1 1V20c0 .6-.4 1-1 1A17 17 0 013 4c0-.6.4-1 1-1h3.5c.6 0 1 .4 1 1 0 1.3.2 2.5.6 3.6.1.3 0 .7-.2 1l-2.3 2.2z" />
        </svg>
        <span className="font-medium text-gray-800">Call {formatTime(call.dialed_at)}</span>
        <OutcomeBadge call={call} />
        {call.outcome === 'answered' && call.duration_s != null && (
          <span className="text-xs font-semibold text-gray-700 tabular-nums">{formatDuration(call.duration_s)}</span>
        )}
        <span className="text-xs text-gray-500">
          {call.number}{call.result_source === 'estimate' ? ' · length estimated' : ''}
        </span>
        {call.location && (
          <a href={call.location.maps_url} target="_blank" rel="noreferrer" className="text-xs text-blue-600 font-medium hover:underline">
            Called from here (± {Math.round(call.location.accuracy_m || 0)} m)
          </a>
        )}
      </div>
      <Recording call={call} getToken={getToken} />
    </div>
  );
}

function RunCard({ run, getToken }) {
  const o = run.outcome;
  const delivered = o && DELIVERED.includes(norm(o.status));
  const returned = o && RETURNED.includes(norm(o.status));
  const [tone, title] = run.current
    ? ['border-blue-200 bg-blue-50/30', 'Out for delivery now']
    : delivered
      ? ['border-emerald-200 bg-emerald-50/30', 'Delivered']
      : returned
        ? ['border-rose-200 bg-rose-50/30', `${o.status}`]
        : o
          ? ['border-rose-200 bg-rose-50/30', `Attempt ${run.attempt}: not delivered`]
          : ['border-gray-200 bg-white', 'Calls with no result yet'];
  const reason = o && !delivered && !returned && o.message ? (o.message.match(/"([^"]+)"/)?.[1] || o.message) : null;
  const who = (o || run.started)?.rider_name;
  return (
    <div className={`rounded-2xl border p-4 ${tone}`}>
      <div className="flex flex-wrap items-baseline gap-x-2 gap-y-1">
        <span className={`font-bold ${delivered ? 'text-emerald-800' : o ? 'text-rose-800' : run.current ? 'text-blue-800' : 'text-gray-900'}`}>{title}</span>
        <span className="text-xs text-gray-500">
          {o ? formatTime(o.at) : run.started ? `since ${formatTime(run.started.at)}` : ''}
          {who ? ` · ${who}` : ''}
        </span>
      </div>
      {reason && <p className="text-sm text-gray-700 mt-1">Reason: {reason}</p>}
      {o && (
        <>
          <p className="text-xs font-semibold text-gray-500 uppercase tracking-wide mt-3">
            Where it was marked {delivered ? 'delivered' : returned ? 'returned' : 'attempted'}
          </p>
          {o.location || o.location_note ? (
            <LocationBlock location={o.location} note={o.location_note} />
          ) : (
            <p className="text-xs text-gray-400 mt-1">No location (sent before location proof began)</p>
          )}
        </>
      )}
      <p className="text-xs font-semibold text-gray-500 uppercase tracking-wide mt-3">
        Calls to the customer{run.calls.length ? ` (${run.calls.length})` : ''}
      </p>
      {run.calls.length === 0 ? (
        <p className="text-xs text-gray-400 mt-1">No calls recorded in this run</p>
      ) : (
        <div className="mt-1">{run.calls.map((c) => <CallRow key={c.ref} call={c} getToken={getToken} />)}</div>
      )}
    </div>
  );
}

function LiveNote({ updatedAt }) {
  if (!updatedAt) return null;
  return (
    <span className="flex items-center gap-1.5 text-xs text-gray-400">
      <span className="w-2 h-2 rounded-full bg-green-500 animate-pulse" aria-hidden="true" />
      Live · updated {updatedAt.toLocaleTimeString('en-PK', { hour: '2-digit', minute: '2-digit' })}
    </span>
  );
}

// Proof only: each delivery try with location and calls. No status history.
export function DeliveryProofView({ proof, getToken, updatedAt, title = 'Delivery proof' }) {
  const runs = deliveryRuns(proof).reverse();
  return (
    <div>
      <div className="flex flex-wrap items-center justify-between gap-2 mb-1">
        <h3 className="text-lg font-bold text-gray-900">{title}</h3>
        <LiveNote updatedAt={updatedAt} />
      </div>
      <p className="text-sm text-gray-500 mb-4 tabular-nums">
        {proof.attempts} attempt{proof.attempts === 1 ? '' : 's'} · {proof.calls_made} call{proof.calls_made === 1 ? '' : 's'} placed · {proof.calls_answered} answered
      </p>
      {runs.length === 0 ? (
        <p className="text-sm text-gray-500">No delivery proof yet. It appears when a rider delivers or attempts this parcel.</p>
      ) : (
        <div className="space-y-3">{runs.map((r, i) => <RunCard key={i} run={r} getToken={getToken} />)}</div>
      )}
    </div>
  );
}

// Tracking only: every status update, newest first. No maps or calls.
export function TrackingHistory({ events, title = 'Tracking history' }) {
  const list = [...(events || [])].sort((a, b) => new Date(b.at) - new Date(a.at));
  return (
    <div>
      <h3 className="text-lg font-bold text-gray-900 mb-4">{title}</h3>
      {list.length === 0 ? (
        <p className="text-sm text-gray-500">No updates yet.</p>
      ) : (
        <ol className="relative pl-6 border-l-2 border-gray-200 space-y-4">
          {list.map((e, i) => (
            <li key={i} className="relative">
              <span className={`absolute -left-[31px] top-1 w-3.5 h-3.5 rounded-full border-2 border-white ${i === 0 ? 'bg-blue-500 ring-4 ring-blue-100' : 'bg-gray-300'}`} aria-hidden="true" />
              <p className={`text-sm font-semibold ${i === 0 ? 'text-blue-700' : 'text-gray-900'}`}>{e.status}</p>
              {e.message && e.message !== `Your parcel status updated to ${e.status}` && (
                <p className="text-sm text-gray-600">{e.message}</p>
              )}
              <p className="text-xs text-gray-400">{formatTime(e.at)}{e.rider_name ? ` · ${e.rider_name}` : ''}</p>
            </li>
          ))}
        </ol>
      )}
    </div>
  );
}

export default function DeliveryProof({ trackingId, getToken }) {
  const { proof, error, updatedAt } = useProof(trackingId, getToken);
  if (error === 'hidden') return null;
  if (!proof) return error ? <p className="text-sm text-red-600">{error}</p> : null;
  return <DeliveryProofView proof={proof} getToken={getToken} updatedAt={updatedAt} />;
}
