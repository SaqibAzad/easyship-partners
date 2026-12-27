'use client';

// Receive a rider's handover on the web, the same rules as the app: the rider
// opens their code in the app and reads out the 6-digit PIN (it works for 2
// minutes); the admin then has 15 minutes to count the cash and type it in,
// and ticks that the online part arrived. A handover that is all online
// needs no PIN. The API checks everything again.

import { useEffect, useRef, useState } from 'react';
import { staffApi } from '@/lib/staffAuth';

const rs = (n) => `Rs ${Math.round(Number(n) || 0).toLocaleString('en-PK')}`;
const input =
  'w-full px-3 py-2.5 bg-white border border-gray-300 text-gray-900 placeholder-gray-400 rounded-lg focus:outline-none focus:border-blue-500 focus:ring-2 focus:ring-blue-100';

function Countdown({ until }) {
  const [now, setNow] = useState(Date.now());
  useEffect(() => {
    const t = setInterval(() => setNow(Date.now()), 1000);
    return () => clearInterval(t);
  }, []);
  const left = Math.max(0, Math.floor((new Date(until).getTime() - now) / 1000));
  const m = Math.floor(left / 60);
  const s = String(left % 60).padStart(2, '0');
  return <span className={left < 120 ? 'text-amber-700' : 'text-gray-500'}>{left ? `${m}:${s} left to confirm` : 'Time is up: ask for a new PIN'}</span>;
}

export default function ReceiveHandover({ handover, onClose, onDone }) {
  const cashDue = Number(handover.cash_amount ?? handover.amount - (handover.online_amount || 0));
  const online = Number(handover.online_amount || 0);
  const needsPin = cashDue > 0;

  const [step, setStep] = useState(needsPin ? 'pin' : 'count');
  const [pin, setPin] = useState('');
  const [scan, setScan] = useState(null);
  const [counted, setCounted] = useState('');
  const [onlineOk, setOnlineOk] = useState(false);
  const [note, setNote] = useState('');
  const [excess, setExcess] = useState(null); // extra cash to give back
  const [excessBack, setExcessBack] = useState(false);
  const [error, setError] = useState('');
  const [busy, setBusy] = useState(false);
  const pinRef = useRef(null);

  useEffect(() => { pinRef.current?.focus(); }, []);

  const checkPin = async (e) => {
    e.preventDefault();
    setBusy(true);
    setError('');
    try {
      const s = await staffApi('admin/cod/scan', { method: 'POST', body: { code: pin.replace(/\s/g, '') } });
      if (s.handover_id !== handover.id) {
        setError(`That PIN belongs to ${s.rider_name || 'another rider'}'s handover. It is now held for you: receive it from its own row.`);
      } else {
        setScan(s);
        setStep('count');
      }
    } catch (err) {
      setError(err.message);
    }
    setBusy(false);
  };

  const receive = async (e) => {
    e.preventDefault();
    setBusy(true);
    setError('');
    try {
      await staffApi(`admin/cod/handovers/${handover.id}/receive`, {
        method: 'POST',
        body: {
          counted_amount: needsPin ? Number(counted) : 0,
          online_received: online > 0 ? onlineOk : false,
          excess_returned: excess ? excessBack : false,
          note: note.trim() || null,
        },
      });
      onDone(`Received ${rs(handover.amount)} from ${handover.rider_name || handover.rider_email}.`);
    } catch (err) {
      const d = err.detail;
      if (d && typeof d === 'object' && d.code === 'excess_cash') {
        setExcess(Number(d.excess));
        setError(d.message);
      } else {
        setError(err.message);
      }
    }
    setBusy(false);
  };

  const reject = async () => {
    const reason = window.prompt(
      `Reject ${rs(handover.amount)} from ${handover.rider_name || handover.rider_email}?\n\nThe cash stays on the rider. Why? (they see this in the app)`);
    if (!reason || !reason.trim()) return;
    setBusy(true);
    setError('');
    try {
      await staffApi(`admin/cod/handovers/${handover.id}/reject`, {
        method: 'POST', body: { note: reason.trim(), counted_amount: counted ? Number(counted) : null },
      });
      onDone(`Rejected. ${rs(handover.amount)} stays with ${handover.rider_name || handover.rider_email}.`);
    } catch (err) {
      setError(err.message);
    }
    setBusy(false);
  };

  const parcels = scan?.parcels || handover.parcels || [];

  return (
    <div className="fixed inset-0 z-50 flex items-center justify-center bg-black/60 p-4" role="dialog" aria-modal="true" aria-labelledby="rcv-title">
      <div className="w-full max-w-lg bg-white border border-gray-200 rounded-2xl shadow-xl max-h-[90vh] overflow-y-auto">
        <div className="flex items-start justify-between gap-3 px-5 pt-5">
          <div>
            <h3 id="rcv-title" className="text-gray-900 font-bold text-lg">Receive from {handover.rider_name || handover.rider_email}</h3>
            <p className="text-gray-500 text-sm">
              {handover.parcel_count} orders · {rs(handover.amount)}
              {online > 0 && <> (cash {rs(cashDue)}, online {rs(online)})</>}
            </p>
          </div>
          <button onClick={onClose} className="text-gray-500 hover:text-gray-900 text-2xl leading-none" aria-label="Close">×</button>
        </div>

        <div className="px-5 py-4 space-y-4">
          {error && <div className="bg-red-500/10 border border-red-200 text-red-700 px-3 py-2 rounded-lg text-sm" role="alert">{error}</div>}

          {step === 'pin' && (
            <form onSubmit={checkPin} className="space-y-3">
              <p className="text-gray-700 text-sm">
                Ask the rider to open <b>Hand over cash</b> in the EasyShip app and read out the <b>6-digit PIN</b> under the QR code. It works for 2 minutes.
              </p>
              <label htmlFor="rcv-pin" className="block text-sm text-gray-500">Rider&apos;s PIN</label>
              <input id="rcv-pin" ref={pinRef} className={`${input} text-2xl tracking-[0.4em] text-center font-mono`} inputMode="numeric"
                autoComplete="one-time-code" maxLength={7} placeholder="••••••" value={pin}
                onChange={(e) => setPin(e.target.value.replace(/[^0-9 ]/g, ''))} required />
              <button type="submit" disabled={busy || pin.replace(/\s/g, '').length !== 6}
                className="w-full py-2.5 rounded-lg bg-blue-600 hover:bg-blue-700 shadow-sm text-white font-semibold disabled:opacity-40">
                {busy ? 'Checking…' : 'Check PIN'}
              </button>
            </form>
          )}

          {step === 'count' && (
            <form onSubmit={receive} className="space-y-4">
              {scan && <p className="text-sm"><Countdown until={scan.receive_until} /></p>}
              {parcels.length > 0 && (
                <details className="text-sm">
                  <summary className="text-gray-500 cursor-pointer">{parcels.length} order{parcels.length === 1 ? "" : "s"} in this handover</summary>
                  <table className="w-full mt-2 text-xs">
                    <tbody>
                      {parcels.map((p) => (
                        <tr key={p.tracking_id} className="border-t border-gray-200">
                          <td className="py-1.5 pr-2 font-mono text-gray-700">{p.tracking_id}</td>
                          <td className="py-1.5 pr-2 text-gray-500">{p.customer_name}</td>
                          <td className="py-1.5 text-right tabular-nums text-gray-900">{rs(p.amount)}</td>
                        </tr>
                      ))}
                    </tbody>
                  </table>
                </details>
              )}

              {needsPin && (
                <div>
                  <label htmlFor="rcv-cash" className="block text-sm text-gray-700 mb-1">
                    Cash you counted <span className="text-gray-500">(should be {rs(cashDue)})</span>
                  </label>
                  <input id="rcv-cash" className={`${input} text-lg tabular-nums`} inputMode="decimal" placeholder="0"
                    value={counted} onChange={(e) => { setCounted(e.target.value.replace(/[^0-9.]/g, '')); setExcess(null); setExcessBack(false); }} required />
                  <p className="text-gray-500 text-xs mt-1">Count the notes yourself and type what you counted, not what the rider says.</p>
                </div>
              )}

              {excess > 0 && (
                <label className="flex items-start gap-2 text-sm text-amber-700 bg-amber-500/10 border border-amber-200 rounded-lg p-3">
                  <input type="checkbox" className="mt-0.5 w-4 h-4" checked={excessBack} onChange={(e) => setExcessBack(e.target.checked)} />
                  I gave the extra {rs(excess)} back to the rider.
                </label>
              )}

              {online > 0 && (
                <label className="flex items-start gap-2 text-sm text-gray-800 bg-gray-50 border border-gray-200 rounded-lg p-3">
                  <input type="checkbox" className="mt-0.5 w-4 h-4" checked={onlineOk} onChange={(e) => setOnlineOk(e.target.checked)} />
                  I checked the account: the online {rs(online)} has arrived.
                </label>
              )}

              <div>
                <label htmlFor="rcv-note" className="block text-sm text-gray-500 mb-1">Note (optional)</label>
                <input id="rcv-note" className={input} maxLength={300} value={note} onChange={(e) => setNote(e.target.value)} />
              </div>

              <button type="submit"
                disabled={busy || (needsPin && !(Number(counted) > 0)) || (online > 0 && !onlineOk) || (excess > 0 && !excessBack)}
                className="w-full py-2.5 rounded-lg bg-blue-600 hover:bg-blue-700 shadow-sm text-white font-semibold disabled:opacity-40">
                {busy ? 'Confirming…' : `Confirm received ${rs(handover.amount)}`}
              </button>
            </form>
          )}

          <div className="flex justify-between items-center pt-1">
            <button onClick={reject} disabled={busy} className="text-sm text-red-700 hover:text-red-800 disabled:opacity-40">Reject handover</button>
            <button onClick={onClose} className="text-sm text-gray-500 hover:text-gray-900">Cancel</button>
          </div>
        </div>
      </div>
    </div>
  );
}
