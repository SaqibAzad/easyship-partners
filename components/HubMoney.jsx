'use client';

// A hub admin's money on the web, the same as in the app: cash with riders,
// handovers waiting for their scan, what they hold to send to EasyShip, and
// what they sent. Cash is received with the rider's 6-digit PIN
// (components/ReceiveHandover.jsx); the app can scan the QR code instead.

import { useState } from 'react';
import { staffApi } from '@/lib/staffAuth';
import ReceiveHandover from './ReceiveHandover';

const rs = (n) => `Rs ${Math.round(Number(n) || 0).toLocaleString('en-PK')}`;
const when = (t) =>
  t ? new Date(t).toLocaleString('en-PK', { day: 'numeric', month: 'short', hour: 'numeric', minute: '2-digit' }) : '—';
const time = (t) => new Date(t).toLocaleTimeString('en-PK', { hour: 'numeric', minute: '2-digit' });

const DEPOSIT = {
  submitted: ['Waiting for Accounts', 'bg-amber-500/15 text-amber-300'],
  approved: ['Approved', 'bg-emerald-500/15 text-emerald-300'],
  rejected: ['Not received', 'bg-red-500/15 text-red-300'],
  cancelled: ['Cancelled', 'bg-slate-700/60 text-slate-300'],
};

function Card({ title, right, children, tone = 'border-slate-800' }) {
  return (
    <section className={`bg-slate-900 border ${tone} rounded-2xl`}>
      <div className="flex items-center justify-between gap-3 px-5 pt-4 pb-3">
        <h2 className="text-white font-bold text-lg">{title}</h2>
        {right}
      </div>
      <div className="px-5 pb-5">{children}</div>
    </section>
  );
}

export default function HubMoney({ summary, riders, waiting, me, onDone, onError }) {
  const [busy, setBusy] = useState(false);
  const [receiving, setReceiving] = useState(null);
  const holding = summary?.holding || { amount: 0, online_amount: 0, handovers: [] };
  const deposits = summary?.deposits || [];
  const waitingDeposit = deposits.find((d) => d.status === 'submitted');
  const day = summary?.payout_day;
  const late = day?.today && day.late;

  const sendAll = async () => {
    const ref = window.prompt(
      `Send ${rs(holding.amount)} to EasyShip?\n\nThat is everything you received from riders (${holding.handovers.length} handover${holding.handovers.length === 1 ? '' : 's'}, ` +
      `cash ${rs(holding.amount - holding.online_amount)}, online ${rs(holding.online_amount)}).\n\n` +
      'Transfer it to the EasyShip account first. Bank slip or transfer reference (optional):', '');
    if (ref === null) return;
    setBusy(true);
    try {
      await staffApi('admin/deposits', {
        method: 'POST',
        body: { amount: holding.amount, handover_ids: holding.handovers.map((h) => h.id), reference: ref.trim() || null },
      });
      onDone(`${rs(holding.amount)} sent to EasyShip. Accounts approves it once it arrives.`);
    } catch (e) {
      onError(e.message);
    } finally {
      setBusy(false);
    }
  };

  const cancel = async (d) => {
    if (!window.confirm(`Cancel sending ${rs(d.amount)}? The money comes back to you to send again.`)) return;
    setBusy(true);
    try {
      await staffApi(`admin/deposits/${d.id}/cancel`, { method: 'POST', body: {} });
      onDone(`Cancelled. ${rs(d.amount)} is back with you to send.`);
    } catch (e) {
      onError(e.message);
    } finally {
      setBusy(false);
    }
  };

  const withRiders = riders.filter((r) => Number(r.pending_total) > 0 || Number(r.awaiting_total) > 0);

  return (
    <div className="space-y-6">
      {receiving && (
        <ReceiveHandover
          handover={receiving}
          onClose={() => { setReceiving(null); onDone(null); }}
          onDone={(msg) => { setReceiving(null); onDone(msg); }}
        />
      )}
      {day?.today && holding.amount > 0 && (
        <div className={`rounded-xl border px-4 py-3 text-sm ${late ? 'border-red-700/50 bg-red-500/10 text-red-200' : 'border-amber-700/50 bg-amber-500/10 text-amber-100'}`}>
          <b className="text-white">Payout day.</b> Clients are paid today at 5 PM.{' '}
          {late ? 'Send your cash to EasyShip now.' : `Send your cash to EasyShip by ${time(day.send_by)} so Accounts can approve it in time.`}
        </div>
      )}

      <Card
        title="Send to EasyShip"
        tone={holding.amount > 0 ? (late ? 'border-red-700/50' : 'border-emerald-700/50') : 'border-slate-800'}
        right={holding.amount > 0 && (
          <button onClick={sendAll} disabled={busy}
            className="px-4 py-2 rounded-lg bg-emerald-600 hover:bg-emerald-500 text-white font-semibold disabled:opacity-50">
            {busy ? 'Sending…' : `Send ${rs(holding.amount)}`}
          </button>
        )}
      >
        {holding.amount > 0 ? (
          <>
            <p className="text-slate-400 text-sm mb-3">
              With you: <b className="text-white tabular-nums">{rs(holding.amount)}</b> (cash {rs(holding.amount - holding.online_amount)},
              online {rs(holding.online_amount)}). Everything is sent together.
            </p>
            <div className="overflow-x-auto">
              <table className="w-full text-sm">
                <thead className="text-slate-500 text-left text-xs">
                  <tr><th className="py-1 pr-3">Rider</th><th className="py-1 pr-3 text-right">Orders</th><th className="py-1 pr-3">Received</th><th className="py-1 text-right">Amount</th></tr>
                </thead>
                <tbody>
                  {holding.handovers.map((h) => (
                    <tr key={h.id} className="border-t border-slate-800">
                      <td className="py-2 pr-3 text-slate-200">{h.rider_name}</td>
                      <td className="py-2 pr-3 text-right tabular-nums">{h.parcel_count}</td>
                      <td className="py-2 pr-3 text-slate-400">{when(h.received_at)}</td>
                      <td className="py-2 text-right tabular-nums text-white">{rs(h.amount)}</td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>
          </>
        ) : (
          <p className="text-slate-500 text-sm">Nothing to send. Cash you receive from riders shows here.</p>
        )}

        {waitingDeposit && (
          <div className="mt-4 flex flex-wrap items-center justify-between gap-3 rounded-xl bg-amber-500/10 border border-amber-700/40 px-4 py-3">
            <p className="text-sm text-amber-100">
              <b className="text-white tabular-nums">{rs(waitingDeposit.amount)}</b> sent {when(waitingDeposit.submitted_at)}, waiting for Accounts
              {waitingDeposit.reference && <> · ref {waitingDeposit.reference}</>}
            </p>
            <button onClick={() => cancel(waitingDeposit)} disabled={busy} className="text-sm text-amber-200 hover:text-white">Cancel</button>
          </div>
        )}

        {deposits.filter((d) => d.status !== 'submitted').length > 0 && (
          <details className="mt-4">
            <summary className="text-slate-400 text-sm cursor-pointer">Earlier sends</summary>
            <table className="w-full text-sm mt-2">
              <tbody>
                {deposits.filter((d) => d.status !== 'submitted').slice(0, 15).map((d) => (
                  <tr key={d.id} className="border-t border-slate-800">
                    <td className="py-2 pr-3 text-slate-400">{when(d.submitted_at)}</td>
                    <td className="py-2 pr-3 tabular-nums text-white">{rs(d.amount)}</td>
                    <td className="py-2 pr-3">
                      <span className={`px-2 py-0.5 rounded-md text-xs font-semibold ${DEPOSIT[d.status]?.[1]}`}>{DEPOSIT[d.status]?.[0] || d.status}</span>
                    </td>
                    <td className="py-2 text-slate-400 text-xs">{d.review_note || d.reference || ''}</td>
                  </tr>
                ))}
              </tbody>
            </table>
          </details>
        )}
      </Card>

      <div className="grid gap-6 lg:grid-cols-2">
        <Card title="Waiting for your scan" right={waiting.length > 0 && <span className="text-violet-300 text-sm tabular-nums">{waiting.length} · {rs(waiting.reduce((a, h) => a + Number(h.amount), 0))}</span>}>
          {waiting.length === 0 ? (
            <p className="text-slate-500 text-sm">No rider is waiting to hand over cash.</p>
          ) : (
            <>
              <table className="w-full text-sm">
                <tbody>
                  {waiting.map((h) => (
                    <tr key={h.id} className="border-t border-slate-800 first:border-0">
                      <td className="py-2 pr-3 text-slate-200">{h.rider_name || h.rider_email}</td>
                      <td className="py-2 pr-3 text-right tabular-nums text-slate-400">{h.parcel_count} orders</td>
                      <td className="py-2 pr-3 text-slate-400">{when(h.submitted_at)}</td>
                      <td className="py-2 pr-3 text-right tabular-nums text-white">
                        {rs(h.amount)}
                        {Number(h.online_amount) > 0 && <div className="text-xs text-slate-500">online {rs(h.online_amount)}</div>}
                      </td>
                      <td className="py-2 text-right">
                        {h.rider_email === me?.email ? (
                          <span className="text-xs text-slate-500" title="You can't receive your own cash">Yours</span>
                        ) : (
                          <button onClick={() => setReceiving(h)}
                            className="px-3 py-1.5 rounded-lg bg-emerald-600 hover:bg-emerald-500 text-white text-xs font-semibold">Receive</button>
                        )}
                      </td>
                    </tr>
                  ))}
                </tbody>
              </table>
              <p className="text-slate-500 text-xs mt-3">Receive with the rider&apos;s 6-digit PIN from their code screen, or scan the code in the app.</p>
            </>
          )}
        </Card>

        <Card title="Cash with riders">
          {withRiders.length === 0 ? (
            <p className="text-slate-500 text-sm">No rider is holding cash.</p>
          ) : (
            <table className="w-full text-sm">
              <thead className="text-slate-500 text-left text-xs">
                <tr><th className="py-1 pr-3">Rider</th><th className="py-1 pr-3 text-right">Not handed over</th><th className="py-1 pr-3">Oldest</th><th className="py-1 text-right">Handed over</th></tr>
              </thead>
              <tbody>
                {withRiders.map((r) => (
                  <tr key={r.rider_email} className="border-t border-slate-800">
                    <td className="py-2 pr-3 text-slate-200">{r.rider_name || r.rider_email}</td>
                    <td className="py-2 pr-3 text-right tabular-nums text-sky-300">{rs(r.pending_total)} <span className="text-slate-500">· {r.pending_count}</span></td>
                    <td className="py-2 pr-3 text-slate-400">{r.oldest_pending_at ? when(r.oldest_pending_at) : '—'}</td>
                    <td className="py-2 text-right tabular-nums text-violet-300">{rs(r.awaiting_total)}</td>
                  </tr>
                ))}
              </tbody>
            </table>
          )}
        </Card>
      </div>
    </div>
  );
}
