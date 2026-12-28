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
  submitted: ['Waiting for Accounts', 'bg-amber-500/15 text-amber-700'],
  approved: ['Approved', 'bg-emerald-500/15 text-emerald-700'],
  rejected: ['Not received', 'bg-red-500/15 text-red-700'],
  cancelled: ['Cancelled', 'bg-gray-100 text-gray-700'],
};

function Card({ title, right, children, tone = 'border-gray-200' }) {
  return (
    <section className={`bg-white border ${tone} rounded-2xl shadow-sm`}>
      <div className="flex items-center justify-between gap-3 px-5 py-3.5 border-b border-gray-100">
        <h2 className="text-gray-900 font-bold text-lg">{title}</h2>
        {right}
      </div>
      <div className="px-5 py-4">{children}</div>
    </section>
  );
}

export default function HubMoney({ summary, riders, waiting, activeEmails = [], me, onDone, onError }) {
  const [busy, setBusy] = useState(false);
  const [receiving, setReceiving] = useState(null);
  const [parcelsFor, setParcelsFor] = useState(null);
  const [allRiders, setAllRiders] = useState(false);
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

  const inHand = (r) => Number(r.ofd_count || 0) + Number(r.attempted_count || 0);
  // Riders holding cash (always, even if their access is off), and active
  // riders (not admins) holding parcels. Most cash first, then most parcels.
  const active = new Set(activeEmails);
  const cashOf = (r) => Number(r.pending_total) + Number(r.awaiting_total);
  const withRiders = riders
    .filter((r) => cashOf(r) > 0 || (inHand(r) > 0 && active.has((r.rider_email || '').toLowerCase())))
    .sort((a, b) => cashOf(b) - cashOf(a) || inHand(b) - inHand(a));
  const shownRiders = allRiders ? withRiders : withRiders.slice(0, 5);
  const parcelsOf = Object.fromEntries(riders.map((r) => [r.rider_email, r]));

  return (
    <div className="space-y-6">
      {receiving && (
        <ReceiveHandover
          handover={receiving}
          onClose={() => { setReceiving(null); onDone(null); }}
          onDone={(msg) => {
            const r = parcelsOf[receiving.rider_email];
            setReceiving(null);
            onDone(msg);
            if (r && inHand(r) > 0) setParcelsFor(r); // now collect the parcels too
          }}
        />
      )}
      {day?.today && holding.amount > 0 && (
        <div className={`rounded-xl border px-4 py-3 text-sm ${late ? 'border-red-200 bg-red-500/10 text-red-700' : 'border-amber-200 bg-amber-500/10 text-amber-700'}`}>
          <b className="text-gray-900">Payout day.</b> Clients are paid today at 5 PM.{' '}
          {late ? 'Send your cash to EasyShip now.' : `Send your cash to EasyShip by ${time(day.send_by)} so Accounts can approve it in time.`}
        </div>
      )}

      <Card
        title="Send to EasyShip"
        tone={holding.amount > 0 ? (late ? 'border-red-200' : 'border-blue-300') : 'border-gray-200'}
        right={holding.amount > 0 && (
          <button onClick={sendAll} disabled={busy}
            className="px-4 py-2 rounded-lg bg-blue-600 hover:bg-blue-700 shadow-sm text-white font-semibold disabled:opacity-50">
            {busy ? 'Sending…' : `Send ${rs(holding.amount)}`}
          </button>
        )}
      >
        {holding.amount > 0 ? (
          <>
            <p className="text-gray-500 text-sm mb-3">
              With you: <b className="text-gray-900 tabular-nums">{rs(holding.amount)}</b> (cash {rs(holding.amount - holding.online_amount)},
              online {rs(holding.online_amount)}). Everything is sent together.
            </p>
            <div className="overflow-x-auto">
              <table className="w-full text-sm">
                <thead className="text-gray-500 text-left text-xs uppercase tracking-wide">
                  <tr><th className="py-1 pr-3">Rider</th><th className="py-1 pr-3 text-right">Orders</th><th className="py-1 pr-3">Received</th><th className="py-1 text-right">Amount</th></tr>
                </thead>
                <tbody>
                  {holding.handovers.map((h) => (
                    <tr key={h.id} className="border-t border-gray-200">
                      <td className="py-2 pr-3 text-gray-800">{h.rider_name}</td>
                      <td className="py-2 pr-3 text-right tabular-nums">{h.parcel_count}</td>
                      <td className="py-2 pr-3 text-gray-500">{when(h.received_at)}</td>
                      <td className="py-2 text-right tabular-nums text-gray-900">{rs(h.amount)}</td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>
          </>
        ) : (
          <p className="text-gray-500 text-sm">Nothing to send. Cash you receive from riders shows here.</p>
        )}

        {waitingDeposit && (
          <div className="mt-4 flex flex-wrap items-center justify-between gap-3 rounded-xl bg-amber-500/10 border border-amber-200 px-4 py-3">
            <p className="text-sm text-amber-700">
              <b className="text-gray-900 tabular-nums">{rs(waitingDeposit.amount)}</b> sent {when(waitingDeposit.submitted_at)}, waiting for Accounts
              {waitingDeposit.reference && <> · ref {waitingDeposit.reference}</>}
            </p>
            <button onClick={() => cancel(waitingDeposit)} disabled={busy} className="px-3 py-1.5 rounded-lg text-sm bg-white border border-amber-300 text-amber-800 hover:bg-amber-50">Cancel</button>
          </div>
        )}

        {deposits.filter((d) => d.status !== 'submitted').length > 0 && (
          <details className="mt-4">
            <summary className="text-blue-600 text-sm font-medium cursor-pointer hover:text-blue-700">Earlier sends</summary>
            <table className="w-full text-sm mt-2">
              <tbody>
                {deposits.filter((d) => d.status !== 'submitted').slice(0, 15).map((d) => (
                  <tr key={d.id} className="border-t border-gray-200">
                    <td className="py-2 pr-3 text-gray-500">{when(d.submitted_at)}</td>
                    <td className="py-2 pr-3 tabular-nums text-gray-900">{rs(d.amount)}</td>
                    <td className="py-2 pr-3">
                      <span className={`px-2 py-0.5 rounded-md text-xs font-semibold ${DEPOSIT[d.status]?.[1]}`}>{DEPOSIT[d.status]?.[0] || d.status}</span>
                    </td>
                    <td className="py-2 text-gray-500 text-xs">{d.review_note || d.reference || ''}</td>
                  </tr>
                ))}
              </tbody>
            </table>
          </details>
        )}
      </Card>

      <div className="space-y-6">
        <Card title="Waiting for your scan" right={waiting.length > 0 && <span className="text-violet-700 text-sm tabular-nums">{waiting.length} · {rs(waiting.reduce((a, h) => a + Number(h.amount), 0))}</span>}>
          {waiting.length === 0 ? (
            <p className="text-gray-500 text-sm">No rider is waiting to hand over cash.</p>
          ) : (
            <>
              <table className="w-full text-sm">
                <tbody>
                  {waiting.map((h) => (
                    <tr key={h.id} className="border-t border-gray-200 first:border-0">
                      <td className="py-2 pr-3 text-gray-800">{h.rider_name || h.rider_email}</td>
                      <td className="py-2 pr-3 text-right tabular-nums text-gray-500">
                        {h.parcel_count} orders
                        {inHand(parcelsOf[h.rider_email] || {}) > 0 && (
                          <div className="text-xs text-amber-700 font-medium">+ collect {inHand(parcelsOf[h.rider_email])} parcels</div>
                        )}
                      </td>
                      <td className="py-2 pr-3 text-gray-500">{when(h.submitted_at)}</td>
                      <td className="py-2 pr-3 text-right tabular-nums text-gray-900">
                        {rs(h.amount)}
                        {Number(h.online_amount) > 0 && <div className="text-xs text-gray-500">online {rs(h.online_amount)}</div>}
                      </td>
                      <td className="py-2 text-right">
                        {h.rider_email === me?.email ? (
                          <span className="text-xs text-gray-500" title="You can't receive your own cash">Yours</span>
                        ) : (
                          <button onClick={() => setReceiving(h)}
                            className="px-3 py-1.5 rounded-lg bg-blue-600 hover:bg-blue-700 shadow-sm text-white text-xs font-semibold">Receive</button>
                        )}
                      </td>
                    </tr>
                  ))}
                </tbody>
              </table>
              <p className="text-gray-500 text-xs mt-3">Receive with the rider&apos;s 6-digit PIN from their code screen, or scan the code in the app.</p>
            </>
          )}
        </Card>

        <Card title="Cash and parcels with riders" right={withRiders.length > 0 && <span className="text-gray-500 text-sm">{withRiders.length} riders</span>}>
          {withRiders.length === 0 ? (
            <p className="text-gray-500 text-sm">No rider is holding cash or parcels.</p>
          ) : (
            <div className="overflow-x-auto rounded-xl border border-gray-200"><table className="w-full text-sm">
              <thead className="bg-gray-50 text-gray-500 text-xs uppercase tracking-wide">
                <tr>
                  <th className="px-3 py-2 text-left font-semibold">Rider</th>
                  <th className="px-3 py-2 text-right font-semibold">Not handed over</th>
                  <th className="px-3 py-2 text-left font-semibold">Oldest</th>
                  <th className="px-3 py-2 text-right font-semibold">Handed over</th>
                  <th className="px-3 py-2 text-right font-semibold">Parcels to collect</th>
                </tr>
              </thead>
              <tbody>
                {shownRiders.map((r) => (
                  <tr key={r.rider_email} className="border-t border-gray-200 align-middle">
                    <td className="px-3 py-2.5 text-gray-900 font-medium">{r.rider_name || r.rider_email}</td>
                    <td className="px-3 py-2.5 text-right tabular-nums text-sky-700 whitespace-nowrap">
                      {rs(r.pending_total)}
                      <div className="text-xs text-gray-500">{r.pending_count} orders</div>
                    </td>
                    <td className="px-3 py-2.5 text-gray-500 whitespace-nowrap">{r.oldest_pending_at ? when(r.oldest_pending_at) : '—'}</td>
                    <td className="px-3 py-2.5 text-right tabular-nums text-violet-700 whitespace-nowrap">{rs(r.awaiting_total)}</td>
                    <td className="px-3 py-2.5 text-right whitespace-nowrap">
                      {inHand(r) > 0 ? (
                        <button onClick={() => setParcelsFor(r)} className="text-blue-600 hover:text-blue-700 font-semibold tabular-nums">
                          {inHand(r)} parcels
                          <div className="text-xs font-normal text-gray-500">
                            {[r.ofd_count > 0 && `${r.ofd_count} out`, r.attempted_count > 0 && `${r.attempted_count} attempted`].filter(Boolean).join(' · ')}
                          </div>
                        </button>
                      ) : <span className="text-gray-400">—</span>}
                    </td>
                  </tr>
                ))}
              </tbody>
            </table></div>
          )}
          {withRiders.length > 5 && (
            <button onClick={() => setAllRiders((v) => !v)} className="mt-3 w-full py-2 rounded-xl bg-gray-50 hover:bg-gray-100 border border-gray-200 text-sm font-medium text-gray-700">
              {allRiders ? 'Show top 5' : `Show all ${withRiders.length} riders`}
            </button>
          )}
        </Card>
      </div>
      {parcelsFor && (
        <div className="fixed inset-0 z-50 bg-black/40 flex items-center justify-center p-4" onClick={() => setParcelsFor(null)}>
          <div className="bg-white rounded-2xl shadow-xl w-full max-w-lg max-h-[80vh] flex flex-col" onClick={(e) => e.stopPropagation()}>
            <div className="flex items-center justify-between px-5 py-4 border-b border-gray-200">
              <div>
                <h3 className="font-semibold text-gray-900">Parcels with {parcelsFor.rider_name || parcelsFor.rider_email}</h3>
                <p className="text-xs text-gray-500">Collect these back when the rider hands over cash.</p>
              </div>
              <button onClick={() => setParcelsFor(null)} className="text-gray-500 hover:text-gray-800 text-xl leading-none" aria-label="Close">×</button>
            </div>
            <div className="overflow-y-auto px-5 py-2">
              <table className="w-full text-sm">
                <tbody>
                  {(parcelsFor.parcels_in_hand || []).map((p) => (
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
          </div>
        </div>
      )}
    </div>
  );
}
