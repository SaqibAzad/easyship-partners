'use client';

// Client requests (shipper advice) for the hub: what clients asked for
// undelivered parcels, where each parcel is, and whether the rider and the hub
// have seen it. Hub admins see their hub; Accounts sees every hub. Refreshes
// every minute.

import { useCallback, useEffect, useState } from 'react';
import { staffApi } from '@/lib/staffAuth';

const when = (v) => (v ? new Date(v).toLocaleString('en-PK', { day: 'numeric', month: 'short', hour: '2-digit', minute: '2-digit' }) : '');
const rs = (n) => `Rs ${Math.round(Number(n) || 0).toLocaleString('en-PK')}`;

export default function HubRequests({ onError }) {
  const [data, setData] = useState(null);
  const [showDone, setShowDone] = useState(false);
  const [busy, setBusy] = useState(null);

  const load = useCallback(async () => {
    try {
      setData(await staffApi('admin/advice'));
    } catch (err) {
      onError?.(err.message);
    }
  }, [onError]);

  useEffect(() => {
    load();
    const t = setInterval(() => { if (document.visibilityState === 'visible') load(); }, 60000);
    return () => clearInterval(t);
  }, [load]);

  const seen = async (id) => {
    setBusy(id);
    try {
      await staffApi(`admin/advice/${id}/seen`, { method: 'POST' });
      await load();
    } catch (err) {
      onError?.(err.message);
    }
    setBusy(null);
  };

  const items = data?.items || [];
  const open = items.filter((i) => i.status === 'open');
  const done = items.filter((i) => i.status !== 'open');
  const shown = showDone ? done : open;

  return (
    <section className="bg-white border border-gray-200 rounded-2xl shadow-sm">
      <div className="flex flex-wrap items-center justify-between gap-3 px-5 pt-4 pb-3">
        <div>
          <h2 className="text-gray-900 font-bold text-lg">
            Client requests
            {data?.unseen > 0 && <span className="ml-2 align-middle text-xs font-semibold bg-blue-500 text-white px-2 py-0.5 rounded-full">{data.unseen} new</span>}
          </h2>
          <p className="text-gray-500 text-sm">Reattempts, new numbers and returns clients asked for. Riders holding the parcel get an alert in the app.</p>
        </div>
        <div className="inline-flex bg-gray-100 border border-gray-200 rounded-xl p-1" role="group" aria-label="Show">
          {[[false, `Open (${open.length})`], [true, `Done, last 2 days (${done.length})`]].map(([k, label]) => (
            <button key={String(k)} onClick={() => setShowDone(k)} aria-pressed={showDone === k}
              className={`px-3 py-1.5 text-sm font-medium rounded-lg ${showDone === k ? 'bg-blue-600 text-white shadow-sm' : 'text-gray-700 hover:text-gray-900'}`}>
              {label}
            </button>
          ))}
        </div>
      </div>
      <div className="px-5 pb-5">
        {!data ? <div className="h-16 bg-gray-50 rounded-xl animate-pulse" /> : shown.length === 0 ? (
          <p className="text-gray-500 text-sm">{showDone ? 'Nothing finished in the last two days.' : 'No open requests.'}</p>
        ) : (
          <ul className="space-y-2">
            {shown.map((a) => (
              <li key={a.id} className={`rounded-xl border p-4 ${a.action === 'return' ? 'border-red-200 border-l-4 border-l-red-500' : 'border-blue-200 border-l-4 border-l-blue-500'} bg-white`}>
                <div className="flex flex-wrap items-start justify-between gap-3">
                  <div className="min-w-0">
                    <p className={`font-semibold ${a.action === 'return' ? 'text-red-700' : 'text-blue-700'}`}>
                      {a.label} <span className="text-gray-500 font-normal text-sm">· {when(a.created_at)}</span>
                    </p>
                    <p className="text-gray-900 text-sm mt-0.5">
                      <span className="font-mono">{a.tracking_id}</span> · {a.customer_name || 'Customer'} · <span className="tabular-nums">{a.customer_phone}</span>
                      {a.client_name && <span className="text-gray-500"> · {a.client_name}</span>}
                    </p>
                    {a.phone && <p className="text-sm text-gray-800">New phone: <strong className="tabular-nums">{a.phone}</strong></p>}
                    {a.address && <p className="text-sm text-gray-800">New address: {a.address}</p>}
                    {a.note && <p className="text-sm text-gray-700 italic">“{a.note}”</p>}
                    <div className="flex flex-wrap gap-1.5 mt-2 text-xs">
                      <span className="bg-gray-100 border border-gray-200 text-gray-700 px-2 py-0.5 rounded-md">
                        {a.where === 'with_rider' ? `With ${a.rider_name || 'a rider'}` : `At the hub · ${a.parcel_now || ''}`}
                      </span>
                      {a.cod > 0 && <span className="bg-gray-100 border border-gray-200 text-gray-700 px-2 py-0.5 rounded-md">{rs(a.cod)}</span>}
                      {a.rider_seen && <span className="bg-emerald-50 border border-emerald-200 text-emerald-700 px-2 py-0.5 rounded-md">Rider saw it {when(a.rider_seen.at)}</span>}
                      {a.hub_seen && <span className="bg-emerald-50 border border-emerald-200 text-emerald-700 px-2 py-0.5 rounded-md">Hub saw it · {a.hub_seen.by}</span>}
                      {a.status !== 'open' && <span className="bg-gray-100 border border-gray-200 text-gray-700 px-2 py-0.5 rounded-md">Done: {a.done_status}</span>}
                    </div>
                  </div>
                  {a.status === 'open' && !a.hub_seen && (
                    <button onClick={() => seen(a.id)} disabled={busy === a.id}
                      className="shrink-0 px-4 py-2 bg-blue-600 hover:bg-blue-700 shadow-sm text-white text-sm font-semibold rounded-xl disabled:opacity-50">
                      {busy === a.id ? 'Saving…' : 'Mark seen'}
                    </button>
                  )}
                </div>
              </li>
            ))}
          </ul>
        )}
      </div>
    </section>
  );
}
