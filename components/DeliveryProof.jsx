'use client';

// ============================================
// DELIVERY PROOF
// ============================================
// What the rider did for one parcel: every status change with where the
// rider was, and every call to the customer with its length and recording.
// Refreshes every 20 seconds while open.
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

function isAttempt(status) {
  const s = (status || '').toLowerCase();
  return s === 'attempted' || s === 'out for return';
}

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

export default function DeliveryProof({ trackingId, getToken }) {
  const [proof, setProof] = useState(null);
  const [error, setError] = useState(null);
  const [updatedAt, setUpdatedAt] = useState(null);
  const timer = useRef(null);

  const load = useCallback(async () => {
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

  if (error === 'hidden') return null;
  if (!proof) {
    return error ? <p className="text-sm text-red-600 mt-6">{error}</p> : null;
  }

  // One timeline, newest first: status changes and calls.
  const items = [
    ...proof.events.map((e) => ({ kind: 'status', at: e.at, data: e })),
    ...proof.calls.map((c) => ({ kind: 'call', at: c.dialed_at, data: c })),
  ].sort((a, b) => new Date(b.at) - new Date(a.at));

  return (
    <div className="mt-8">
      <div className="flex items-center justify-between mb-4">
        <h3 className="text-lg font-bold text-gray-900">Delivery proof</h3>
        {updatedAt && (
          <span className="flex items-center gap-1.5 text-xs text-gray-400">
            <span className="w-2 h-2 rounded-full bg-green-500 animate-pulse" />
            Live · updated {updatedAt.toLocaleTimeString('en-PK', { hour: '2-digit', minute: '2-digit' })}
          </span>
        )}
      </div>

      <div className="grid grid-cols-3 gap-3 mb-6">
        <div className="rounded-2xl p-4 text-white bg-gradient-to-br from-rose-500 to-rose-700">
          <p className="text-2xl font-bold">{proof.attempts}</p>
          <p className="text-xs text-white/90">Delivery attempts</p>
        </div>
        <div className="rounded-2xl p-4 text-white bg-gradient-to-br from-blue-500 to-blue-700">
          <p className="text-2xl font-bold">{proof.calls_made}</p>
          <p className="text-xs text-white/90">Calls to customer</p>
        </div>
        <div className="rounded-2xl p-4 text-white bg-gradient-to-br from-emerald-500 to-emerald-700">
          <p className="text-2xl font-bold">{proof.calls_answered}</p>
          <p className="text-xs text-white/90">Calls answered</p>
        </div>
      </div>

      {items.length === 0 ? (
        <p className="text-gray-500 text-sm">No rider activity yet.</p>
      ) : (
        <div className="space-y-3">
          {items.map((item, i) =>
            item.kind === 'status' ? (
              <div
                key={`s${i}`}
                className={`rounded-2xl border p-4 ${isAttempt(item.data.status) ? 'border-rose-200 bg-rose-50/40' : 'border-gray-200 bg-white'}`}
              >
                <div className="flex flex-wrap items-center gap-2">
                  <span className={`text-sm font-bold ${isAttempt(item.data.status) ? 'text-rose-700' : 'text-gray-900'}`}>
                    {item.data.status}
                  </span>
                  <span className="text-xs text-gray-400">{formatTime(item.data.at)}</span>
                  {item.data.rider_name && <span className="text-xs text-gray-500">· {item.data.rider_name}</span>}
                </div>
                {item.data.message && <p className="text-sm text-gray-600 mt-1">{item.data.message}</p>}
                <LocationBlock location={item.data.location} note={item.data.location_note} />
              </div>
            ) : (
              <div key={`c${i}`} className="rounded-2xl border border-gray-200 bg-white p-4">
                <div className="flex flex-wrap items-center gap-2">
                  <span className="inline-flex items-center gap-1.5 text-sm font-bold text-gray-900">
                    <svg className="w-4 h-4 text-blue-600" viewBox="0 0 24 24" fill="currentColor">
                      <path d="M6.6 10.8a15.1 15.1 0 006.6 6.6l2.2-2.2c.3-.3.7-.4 1-.2 1.1.4 2.3.6 3.6.6.6 0 1 .4 1 1V20c0 .6-.4 1-1 1A17 17 0 013 4c0-.6.4-1 1-1h3.5c.6 0 1 .4 1 1 0 1.3.2 2.5.6 3.6.1.3 0 .7-.2 1l-2.3 2.2z" />
                    </svg>
                    Call to customer
                  </span>
                  <OutcomeBadge call={item.data} />
                  {item.data.outcome === 'answered' && item.data.duration_s != null && (
                    <span className="text-xs font-semibold text-gray-700">{formatDuration(item.data.duration_s)}</span>
                  )}
                </div>
                <p className="text-xs text-gray-500 mt-1">
                  {formatTime(item.data.dialed_at)} · {item.data.number}
                  {item.data.rider_name ? ` · ${item.data.rider_name}` : ''}
                  {item.data.result_source === 'estimate' ? ' · length estimated' : ''}
                </p>
                <Recording call={item.data} getToken={getToken} />
                {item.data.location && (
                  <a
                    href={item.data.location.maps_url}
                    target="_blank"
                    rel="noreferrer"
                    className="inline-block mt-2 text-xs text-blue-600 font-medium hover:underline"
                  >
                    Where the rider called from (± {Math.round(item.data.location.accuracy_m || 0)} m)
                  </a>
                )}
              </div>
            ),
          )}
        </div>
      )}
    </div>
  );
}
