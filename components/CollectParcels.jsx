'use client';

// After cash, the admin takes back every parcel the rider still holds.
// Scan each barcode (a USB scanner types it and presses Enter) or type it:
// the parcel goes to the EasyShip warehouse and leaves the list here and on
// the rider's phone. The list refreshes every few seconds.

import { useCallback, useEffect, useRef, useState } from 'react';
import { staffApi } from '@/lib/staffAuth';

export default function CollectParcels({ rider, afterCash = false, onClose }) {
  const email = rider.rider_email;
  const name = rider.rider_name || email;
  const [list, setList] = useState(rider.parcels_in_hand || []);
  const [done, setDone] = useState([]);
  const [code, setCode] = useState('');
  const [busy, setBusy] = useState(false);
  const [msg, setMsg] = useState(null); // { tone, text }
  const input = useRef(null);
  const path = `admin/cod/riders/${encodeURIComponent(email)}/parcels`;

  const refresh = useCallback(async () => {
    try {
      const r = await staffApi(path);
      setList(r.parcels);
    } catch {
      /* keep the last list; the next tick tries again */
    }
  }, [path]);

  useEffect(() => {
    refresh();
    const t = setInterval(refresh, 5000);
    return () => clearInterval(t);
  }, [refresh]);

  useEffect(() => { input.current?.focus(); }, [busy]);

  const scan = async (e) => {
    e.preventDefault();
    const tid = code.trim().toUpperCase();
    if (!tid || busy) return;
    setBusy(true);
    setMsg(null);
    try {
      const r = await staffApi(`${path}/collect`, { method: 'POST', body: { tracking_id: tid } });
      setList(r.parcels);
      if (r.already) {
        setMsg({ tone: 'gray', text: `${tid} was already collected.` });
      } else {
        setDone((d) => [tid, ...d]);
        setMsg({ tone: 'green', text: `${tid} received at the warehouse.` });
      }
    } catch (err) {
      setMsg({ tone: 'red', text: err.message || `Could not collect ${tid}.` });
    } finally {
      setCode('');
      setBusy(false);
    }
  };

  const close = () => {
    if (list.length > 0 && !window.confirm(`${name} still has ${list.length} parcel${list.length === 1 ? '' : 's'}. Close anyway?`)) return;
    onClose();
  };

  const allDone = list.length === 0;
  const tone = { green: 'bg-emerald-50 text-emerald-800 border-emerald-200', red: 'bg-red-50 text-red-700 border-red-200', gray: 'bg-gray-50 text-gray-700 border-gray-200' };

  return (
    <div className="fixed inset-0 z-50 bg-black/40 flex items-center justify-center p-4">
      <div className="bg-white rounded-2xl shadow-xl w-full max-w-lg max-h-[88vh] flex flex-col" role="dialog" aria-label={`Collect parcels from ${name}`}>
        <div className="flex items-start justify-between gap-3 px-5 py-4 border-b border-gray-200">
          <div>
            {afterCash && <p className="text-xs font-semibold text-emerald-700 mb-0.5">Cash received. Now the parcels.</p>}
            <h3 className="font-semibold text-gray-900">Collect parcels from {name}</h3>
            <p className="text-xs text-gray-500">
              {allDone ? 'Nothing left with the rider.' : `${list.length} left · ${done.length} scanned`}
            </p>
          </div>
          <button onClick={close} className="text-gray-500 hover:text-gray-800 text-xl leading-none" aria-label="Close">×</button>
        </div>

        {allDone ? (
          <div className="px-5 py-10 text-center">
            <div className="mx-auto mb-3 h-14 w-14 rounded-full bg-emerald-100 text-emerald-700 flex items-center justify-center text-3xl">✓</div>
            <p className="text-lg font-semibold text-gray-900">All done</p>
            <p className="text-sm text-gray-500 mt-1">
              {done.length > 0 ? `${done.length} parcel${done.length === 1 ? '' : 's'} back at the EasyShip warehouse. ` : ''}
              {name}&apos;s phone shows the same.
            </p>
            <button onClick={onClose} className="mt-5 px-5 py-2 rounded-lg bg-blue-600 hover:bg-blue-700 shadow-sm text-white text-sm font-semibold">Done</button>
          </div>
        ) : (
          <>
            <form onSubmit={scan} className="px-5 pt-4">
              <label className="block text-xs font-medium text-gray-600 mb-1" htmlFor="collect-code">Scan or type the tracking ID</label>
              <div className="flex gap-2">
                <input
                  id="collect-code"
                  ref={input}
                  value={code}
                  onChange={(e) => setCode(e.target.value)}
                  disabled={busy}
                  autoComplete="off"
                  placeholder="ISB26120000617"
                  className="flex-1 font-mono bg-white border border-gray-300 rounded-lg px-3 py-2 focus:outline-none focus:border-blue-500"
                />
                <button type="submit" disabled={busy || !code.trim()}
                  className="px-4 py-2 rounded-lg bg-blue-600 hover:bg-blue-700 shadow-sm text-white text-sm font-semibold disabled:opacity-50">
                  {busy ? 'Saving…' : 'Collect'}
                </button>
              </div>
              {msg && <p className={`mt-2 text-sm border rounded-lg px-3 py-2 ${tone[msg.tone]}`}>{msg.text}</p>}
            </form>
            <div className="overflow-y-auto px-5 py-3">
              <table className="w-full text-sm">
                <tbody>
                  {list.map((p) => (
                    <tr key={p.tracking_id} className="border-t border-gray-200 first:border-0">
                      <td className="py-2 pr-3 font-mono text-gray-900">{p.tracking_id}</td>
                      <td className="py-2 pr-3 text-gray-600">{p.customer_name}{p.customer_city ? `, ${p.customer_city}` : ''}</td>
                      <td className="py-2 text-right">
                        <span className={`px-2 py-0.5 rounded-md text-xs font-semibold ${p.status === 'Attempted' ? 'bg-amber-50 text-amber-800' : 'bg-blue-50 text-blue-700'}`}>{p.status}</span>
                      </td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>
          </>
        )}
      </div>
    </div>
  );
}
