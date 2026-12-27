'use client';

// EasyShip Accounts: pay clients. Invoices are made every Monday and Thursday
// at 5 PM for orders whose money EasyShip has; early-payment requests are paid
// at 11 PM the same day. Transfer from the bank, then mark paid with the
// bank reference: the client sees it straight away.

import { Fragment, useCallback, useEffect, useState } from 'react';
import { staffApi } from '@/lib/staffAuth';

const rs = (n) => `Rs ${Math.round(Number(n) || 0).toLocaleString('en-PK')}`;
const when = (t) =>
  t ? new Date(t).toLocaleString('en-PK', { weekday: 'short', day: 'numeric', month: 'short', hour: 'numeric', minute: '2-digit' }) : '—';

function isPayoutDay() {
  const d = new Date(new Date().toLocaleString('en-US', { timeZone: 'Asia/Karachi' }));
  return d.getDay() === 1 || d.getDay() === 4;
}

export default function StaffPayouts({ hubs = [], onDone, onError }) {
  const [due, setDue] = useState(null);
  const [paid, setPaid] = useState([]);
  const [billing, setBilling] = useState([]);
  const [busy, setBusy] = useState(null);
  const [showCharges, setShowCharges] = useState(false);
  const [unavailable, setUnavailable] = useState('');

  const load = useCallback(async () => {
    try {
      const [d, p, b] = await Promise.all([
        staffApi('accounts/payouts?status=due'), staffApi('accounts/payouts?status=paid'), staffApi('accounts/payouts/billing'),
      ]);
      setDue(d);
      setPaid(p.slice(0, 10));
      setBilling(b);
      setUnavailable('');
    } catch (e) {
      setUnavailable(e.message);
    }
  }, []);
  useEffect(() => { load(); }, [load]);

  const markPaid = async (inv) => {
    const warn = inv.bank_changed_recently ? '\n\nThis client changed their bank account in the last 2 days. Call them to confirm it first.' : '';
    const ref = window.prompt(
      `Mark ${inv.number} paid: ${rs(inv.net_amount)} to ${inv.client_name}?\n\n${inv.bank.account_title} · ${inv.bank.bank_name} · ${inv.bank.account_number}${warn}\n\nBank transfer reference:`);
    if (!ref || ref.trim().length < 3) return;
    setBusy(inv.id);
    try {
      await staffApi(`accounts/payouts/${inv.id}/paid`, { method: 'POST', body: { reference: ref.trim() } });
      onDone(`${inv.number} marked paid: ${rs(inv.net_amount)} to ${inv.client_name}.`);
      load();
    } catch (e) {
      onError(e.message);
    } finally {
      setBusy(null);
    }
  };

  const setCharge = async (c) => {
    const v = window.prompt(`Charge per parcel for ${c.client_name} (covers delivery and return):`, String(c.charge_per_parcel));
    if (v === null) return;
    const n = Number(v);
    if (!Number.isFinite(n) || n < 0) return onError('Enter a number like 200');
    try {
      setBilling(await staffApi(`accounts/payouts/billing/${c.client_id}`, { method: 'PUT', body: { charge_per_parcel: n } }));
      onDone(`${c.client_name}: ${rs(n)} per parcel from now on.`);
    } catch (e) {
      onError(e.message);
    }
  };

  const holding = hubs.filter((h) => (h.cash?.received_by_admins || 0) > 0);
  const dueTotal = (due || []).reduce((a, i) => a + i.net_amount, 0);

  return (
    <section className="bg-white border border-gray-200 rounded-2xl shadow-sm p-5">
      <div className="flex items-baseline justify-between gap-3 mb-3 flex-wrap">
        <h2 className="text-gray-900 font-bold text-lg">Pay clients</h2>
        {due?.length > 0 && <p className="text-amber-700 text-sm tabular-nums">{due.length} to pay · {rs(dueTotal)}</p>}
      </div>

      {isPayoutDay() && (
        <div className="mb-3 rounded-xl border border-sky-200 bg-sky-500/10 px-4 py-3 text-sm text-sky-700">
          <b className="text-gray-900">Payout day.</b> Invoices are made at 5 PM for money approved by then.
          {holding.length > 0
            ? <> Hubs still holding cash: {holding.map((h) => `${h.code} (${rs(h.cash.received_by_admins)})`).join(', ')}.</>
            : <> No hub is holding unsent cash.</>}
        </div>
      )}

      {unavailable ? (
        <p className="text-gray-500 text-sm">{unavailable}</p>
      ) : due === null ? (
        <p className="text-gray-500 text-sm">Loading…</p>
      ) : due.length === 0 ? (
        <p className="text-gray-500 text-sm">Nothing to pay. Invoices appear here every Monday and Thursday at 5 PM, and early-payment requests as clients make them.</p>
      ) : (
        <div className="overflow-x-auto bg-white border border-amber-300 rounded-xl">
          <table className="w-full text-sm">
            <thead className="bg-gray-50 text-gray-500 text-left text-xs uppercase tracking-wide">
              <tr>
                <th className="px-4 py-3">Client</th><th className="px-4 py-3">Invoice</th><th className="px-4 py-3">Pay by</th>
                <th className="px-4 py-3 text-right">Orders</th><th className="px-4 py-3 text-right">Amount</th>
                <th className="px-4 py-3">Bank account</th><th className="px-4 py-3 text-right" />
              </tr>
            </thead>
            <tbody>
              {due.map((i) => (
                <tr key={i.id} className="border-t border-gray-200 align-top">
                  <td className="px-4 py-3 text-gray-900 font-medium">{i.client_name}</td>
                  <td className="px-4 py-3 text-gray-700">
                    {i.number}
                    {i.kind === 'early' && <span className="ml-2 px-1.5 py-0.5 rounded bg-sky-500/15 text-sky-700 text-xs font-semibold">Early</span>}
                  </td>
                  <td className="px-4 py-3 text-gray-700">{when(i.cycle_at)}</td>
                  <td className="px-4 py-3 text-right tabular-nums text-gray-700">{i.delivered_count + i.returned_count}</td>
                  <td className="px-4 py-3 text-right tabular-nums text-gray-900 font-semibold">{rs(i.net_amount)}</td>
                  <td className="px-4 py-3 text-gray-700">
                    {i.bank ? (
                      <>
                        <div className="text-gray-900">{i.bank.account_title}</div>
                        <div className="text-xs">{i.bank.bank_name} · <span className="font-mono select-all">{i.bank.account_number}</span></div>
                        {i.bank_changed_recently && <div className="text-xs text-amber-700 mt-1">Changed in the last 2 days: call to confirm</div>}
                      </>
                    ) : <span className="text-red-700 text-xs">No bank account yet</span>}
                  </td>
                  <td className="px-4 py-3 text-right">
                    <button onClick={() => markPaid(i)} disabled={!i.bank || busy === i.id}
                      className="px-3 py-1.5 rounded-lg bg-blue-600 hover:bg-blue-700 shadow-sm text-white text-xs font-semibold disabled:opacity-40">
                      {busy === i.id ? 'Saving…' : 'Mark paid'}
                    </button>
                  </td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      )}

      {paid.length > 0 && (
        <details className="mt-3">
          <summary className="text-blue-600 text-sm font-medium cursor-pointer hover:text-blue-700">Recently paid</summary>
          <div className="mt-2 overflow-x-auto bg-white border border-gray-200 rounded-xl">
            <table className="w-full text-sm">
              <tbody>
                {paid.map((i) => (
                  <tr key={i.id} className="border-t border-gray-200 first:border-0">
                    <td className="px-4 py-2 text-gray-800">{i.client_name}</td>
                    <td className="px-4 py-2 text-gray-500">{i.number}</td>
                    <td className="px-4 py-2 text-right tabular-nums text-gray-900">{rs(i.net_amount)}</td>
                    <td className="px-4 py-2 text-gray-500">{when(i.paid_at)}</td>
                    <td className="px-4 py-2 text-gray-500">Ref {i.paid_reference}</td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        </details>
      )}

      <button onClick={() => setShowCharges((v) => !v)} className="mt-3 text-sm font-medium text-blue-600 hover:text-blue-700">
        {showCharges ? 'Hide' : 'Show'} client charges
      </button>
      {showCharges && (
        <div className="mt-2 overflow-x-auto bg-white border border-gray-200 rounded-xl">
          <table className="w-full text-sm">
            <thead className="bg-gray-50 text-gray-500 text-left text-xs uppercase tracking-wide">
              <tr><th className="px-4 py-2">Client</th><th className="px-4 py-2 text-right">Per parcel</th><th className="px-4 py-2">Payouts from</th><th className="px-4 py-2">Bank</th><th className="px-4 py-2" /></tr>
            </thead>
            <tbody>
              {billing.map((c) => (
                <Fragment key={c.client_id}>
                  <tr className="border-t border-gray-200">
                    <td className="px-4 py-2 text-gray-900">{c.client_name}</td>
                    <td className="px-4 py-2 text-right tabular-nums text-gray-900">{rs(c.charge_per_parcel)}</td>
                    <td className="px-4 py-2 text-gray-500">{when(c.payouts_from)}</td>
                    <td className="px-4 py-2 text-gray-500">{c.bank ? `${c.bank.bank_name} · ${c.bank.account_number}` : '—'}</td>
                    <td className="px-4 py-2 text-right">
                      <button onClick={() => setCharge(c)} className="text-xs text-blue-600 font-medium hover:text-blue-700">Change</button>
                    </td>
                  </tr>
                </Fragment>
              ))}
            </tbody>
          </table>
        </div>
      )}
    </section>
  );
}
