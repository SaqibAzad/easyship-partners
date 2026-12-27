'use client';

// Payments: what EasyShip owes the client and when it is paid.
// Invoices are made every Monday and Thursday at 5 PM for orders whose money
// has reached EasyShip. Orders already with EasyShip can be paid early,
// free, at 11 PM the same day. One charge per parcel covers delivery and return.

import { Fragment, useCallback, useEffect, useMemo, useState } from 'react';
import { useAuth } from '@/contexts/AuthContext';
import { clientApi, rupees, formatWhen } from '@/lib/clientApi';

const TABS = [
  { key: 'invoices', label: 'Invoices' },
  { key: 'early', label: 'Early payment' },
  { key: 'way', label: 'Money on the way' },
  { key: 'bank', label: 'Bank account' },
];

const STATUS = {
  due: { label: 'To be paid', cls: 'bg-amber-50 text-amber-800 border-amber-200' },
  paid: { label: 'Paid', cls: 'bg-emerald-50 text-emerald-800 border-emerald-200' },
  carried: { label: 'Carried forward', cls: 'bg-gray-50 text-gray-700 border-gray-200' },
  closed: { label: 'Nothing to pay', cls: 'bg-gray-50 text-gray-600 border-gray-200' },
};

const STAGE = {
  with_rider: { label: 'With rider', cls: 'bg-blue-50 text-blue-800 border-blue-200' },
  at_hub: { label: 'At EasyShip hub', cls: 'bg-indigo-50 text-indigo-800 border-indigo-200' },
  sent_to_easyship: { label: 'Being confirmed by EasyShip', cls: 'bg-violet-50 text-violet-800 border-violet-200' },
};

function day(value) {
  if (!value) return '';
  return new Date(value).toLocaleString('en-PK', { weekday: 'short', day: 'numeric', month: 'short', hour: 'numeric', minute: '2-digit' });
}

function Chip({ cls, children }) {
  return <span className={`inline-flex items-center border rounded-lg px-2 py-0.5 text-xs font-medium whitespace-nowrap ${cls}`}>{children}</span>;
}

function Tile({ label, value, note, tone = 'text-gray-900' }) {
  return (
    <div className="bg-white rounded-2xl border border-gray-200 p-5">
      <div className="text-xs text-gray-500 uppercase tracking-wide">{label}</div>
      <div className={`text-2xl font-bold tabular-nums mt-1 ${tone}`}>{value}</div>
      {note && <div className="text-sm text-gray-500 mt-1">{note}</div>}
    </div>
  );
}

function csv(rows, name) {
  const esc = (v) => `"${String(v ?? '').replace(/"/g, '""')}"`;
  const text = rows.map((r) => r.map(esc).join(',')).join('\n');
  const url = URL.createObjectURL(new Blob([text], { type: 'text/csv' }));
  const a = document.createElement('a');
  a.href = url;
  a.download = name;
  a.click();
  URL.revokeObjectURL(url);
}

// ---------------------------------------------------------------- invoices

function InvoiceDetail({ id, getToken }) {
  const [inv, setInv] = useState(null);
  const [error, setError] = useState('');
  useEffect(() => {
    clientApi(getToken, `payments/invoices/${id}`).then(setInv).catch((e) => setError(e.message));
  }, [id, getToken]);
  if (error) return <p className="text-sm text-red-600 p-4">{error}</p>;
  if (!inv) return <p className="text-sm text-gray-500 p-4">Loading…</p>;
  const download = () => csv([
    ['Tracking ID', 'Order #', 'Customer', 'City', 'Type', 'COD', 'Charge', 'Net', 'Date'],
    ...inv.items.map((i) => [i.tracking_id, i.order_ref_number, i.customer_name, i.customer_city,
      i.kind === 'returned' ? 'Returned' : 'Delivered', i.cod_amount, i.charge, i.net, i.event_at]),
  ], `${inv.number}.csv`);
  return (
    <div className="p-4 bg-gray-50 border-t border-gray-100">
      <div className="flex flex-wrap items-center justify-between gap-3 mb-3">
        <div className="text-sm text-gray-600">
          {inv.items.length} orders
          {inv.carried_in !== 0 && <> · includes earlier balance of <b>{rupees(inv.carried_in)}</b></>}
          {inv.paid_reference && <> · bank reference <b>{inv.paid_reference}</b></>}
        </div>
        <button onClick={download} className="px-3 py-1.5 text-sm bg-white border border-gray-200 rounded-lg hover:border-blue-400">
          Download CSV
        </button>
      </div>
      <div className="overflow-x-auto max-h-96 overflow-y-auto rounded-xl border border-gray-200 bg-white">
        <table className="w-full text-sm">
          <thead className="bg-gray-50 text-gray-500 text-xs uppercase tracking-wide sticky top-0">
            <tr>
              <th className="text-left px-3 py-2">Tracking ID</th>
              <th className="text-left px-3 py-2">Order #</th>
              <th className="text-left px-3 py-2">Customer</th>
              <th className="text-left px-3 py-2">Type</th>
              <th className="text-right px-3 py-2">COD</th>
              <th className="text-right px-3 py-2">Charge</th>
              <th className="text-right px-3 py-2">Net</th>
            </tr>
          </thead>
          <tbody className="divide-y divide-gray-100">
            {inv.items.map((i) => (
              <tr key={i.tracking_id}>
                <td className="px-3 py-2 font-mono text-xs">{i.tracking_id}</td>
                <td className="px-3 py-2">{i.order_ref_number}</td>
                <td className="px-3 py-2">{i.customer_name}<div className="text-xs text-gray-400">{i.customer_city}</div></td>
                <td className="px-3 py-2">{i.kind === 'returned' ? 'Returned' : 'Delivered'}</td>
                <td className="px-3 py-2 text-right tabular-nums">{rupees(i.cod_amount)}</td>
                <td className="px-3 py-2 text-right tabular-nums text-gray-500">−{rupees(i.charge)}</td>
                <td className={`px-3 py-2 text-right tabular-nums font-medium ${i.net < 0 ? 'text-red-600' : ''}`}>{rupees(i.net)}</td>
              </tr>
            ))}
          </tbody>
        </table>
      </div>
    </div>
  );
}

function Invoices({ getToken }) {
  const [rows, setRows] = useState(null);
  const [open, setOpen] = useState(null);
  const [error, setError] = useState('');
  useEffect(() => {
    clientApi(getToken, 'payments/invoices').then(setRows).catch((e) => setError(e.message));
  }, [getToken]);
  if (error) return <p className="text-sm text-red-600">{error}</p>;
  if (!rows) return <p className="text-sm text-gray-500">Loading invoices…</p>;
  if (!rows.length) {
    return <p className="text-sm text-gray-500 py-8 text-center">No invoices yet. The first one is made at the next Monday or Thursday 5 PM cycle.</p>;
  }
  return (
    <div className="overflow-x-auto">
      <table className="w-full text-sm">
        <thead className="text-gray-500 text-xs uppercase tracking-wide border-b border-gray-200">
          <tr>
            <th className="text-left px-3 py-3">Invoice</th>
            <th className="text-left px-3 py-3">Cycle</th>
            <th className="text-right px-3 py-3">Delivered</th>
            <th className="text-right px-3 py-3">Returned</th>
            <th className="text-right px-3 py-3">COD collected</th>
            <th className="text-right px-3 py-3">Charges</th>
            <th className="text-right px-3 py-3">You receive</th>
            <th className="text-left px-3 py-3">Status</th>
          </tr>
        </thead>
        <tbody className="divide-y divide-gray-100">
          {rows.map((r) => (
            <Fragment key={r.id}>
              <tr className="hover:bg-gray-50 cursor-pointer" onClick={() => setOpen(open === r.id ? null : r.id)}>
                <td className="px-3 py-3 font-medium text-blue-600">
                  {r.number}
                  {r.kind === 'early' && <span className="ml-2"><Chip cls="bg-blue-50 text-blue-700 border-blue-200">Early</Chip></span>}
                </td>
                <td className="px-3 py-3 text-gray-600">{day(r.cycle_at)}</td>
                <td className="px-3 py-3 text-right tabular-nums">{r.delivered_count}</td>
                <td className="px-3 py-3 text-right tabular-nums">{r.returned_count}</td>
                <td className="px-3 py-3 text-right tabular-nums">{rupees(r.cod_amount)}</td>
                <td className="px-3 py-3 text-right tabular-nums text-gray-500">−{rupees(r.charges)}</td>
                <td className={`px-3 py-3 text-right tabular-nums font-semibold ${r.net_amount < 0 ? 'text-red-600' : ''}`}>{rupees(r.net_amount)}</td>
                <td className="px-3 py-3">
                  <Chip cls={(STATUS[r.status] || STATUS.closed).cls}>{(STATUS[r.status] || STATUS.closed).label}</Chip>
                  {r.status === 'paid' && <div className="text-xs text-gray-400 mt-1">{formatWhen(r.paid_at)}</div>}
                  {r.status === 'carried' && r.carried_into && <div className="text-xs text-gray-400 mt-1">into {r.carried_into}</div>}
                </td>
              </tr>
              {open === r.id && (
                <tr><td colSpan={8} className="p-0"><InvoiceDetail id={r.id} getToken={getToken} /></td></tr>
              )}
            </Fragment>
          ))}
        </tbody>
      </table>
    </div>
  );
}

// ---------------------------------------------------------------- early payment

function Early({ getToken, hasBank, onRequested, goBank }) {
  const [data, setData] = useState(null);
  const [picked, setPicked] = useState(new Set());
  const [busy, setBusy] = useState(false);
  const [msg, setMsg] = useState(null);
  const load = useCallback(() => {
    clientApi(getToken, 'payments/ready').then((d) => { setData(d); setPicked(new Set()); })
      .catch((e) => setMsg({ error: e.message }));
  }, [getToken]);
  useEffect(load, [load]);

  const early = useMemo(() => (data?.items || []).filter((i) => i.early_ok), [data]);
  const others = useMemo(() => (data?.items || []).filter((i) => !i.early_ok), [data]);
  const total = early.filter((i) => picked.has(i.tracking_id)).reduce((s, i) => s + i.net, 0);
  const toggle = (tid) => setPicked((p) => { const n = new Set(p); n.has(tid) ? n.delete(tid) : n.add(tid); return n; });
  const all = picked.size === early.length && early.length > 0;

  const request = async () => {
    setBusy(true);
    setMsg(null);
    try {
      const inv = await clientApi(getToken, 'payments/early', { method: 'POST', body: { tracking_ids: [...picked] } });
      setMsg({ ok: `Requested. ${inv.number}: ${rupees(inv.net_amount)} will be paid ${day(inv.cycle_at)}.` });
      load();
      onRequested();
    } catch (e) {
      setMsg({ error: e.message });
    }
    setBusy(false);
  };

  if (!data) return <p className="text-sm text-gray-500">{msg?.error || 'Loading…'}</p>;
  return (
    <div>
      <div className="rounded-xl bg-blue-50 border border-blue-100 p-4 mb-5 text-sm text-blue-900">
        These orders&apos; money has reached EasyShip. Pick any of them to be paid <b>{day(data.early_pay_at)}</b>, free of charge,
        instead of waiting for the next invoice ({day(data.next_cycle_at)}). Requests after 9 PM are paid the next night.
      </div>
      {msg?.ok && <div className="mb-4 rounded-xl bg-emerald-50 border border-emerald-200 p-3 text-sm text-emerald-800" role="status">{msg.ok}</div>}
      {msg?.error && <div className="mb-4 rounded-xl bg-red-50 border border-red-200 p-3 text-sm text-red-700" role="alert">{msg.error}</div>}
      {!early.length ? (
        <p className="text-sm text-gray-500 py-6 text-center">No orders ready for early payment right now. Money shows up here once EasyShip receives it from the hub.</p>
      ) : (
        <>
          <div className="overflow-x-auto rounded-xl border border-gray-200">
            <table className="w-full text-sm">
              <thead className="bg-gray-50 text-gray-500 text-xs uppercase tracking-wide">
                <tr>
                  <th className="px-3 py-2 w-10">
                    <input type="checkbox" aria-label="Select all" checked={all}
                      onChange={() => setPicked(all ? new Set() : new Set(early.map((i) => i.tracking_id)))} className="w-4 h-4" />
                  </th>
                  <th className="text-left px-3 py-2">Tracking ID</th>
                  <th className="text-left px-3 py-2">Order #</th>
                  <th className="text-left px-3 py-2">Customer</th>
                  <th className="text-left px-3 py-2">Received by EasyShip</th>
                  <th className="text-right px-3 py-2">COD</th>
                  <th className="text-right px-3 py-2">Charge</th>
                  <th className="text-right px-3 py-2">You receive</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-gray-100">
                {early.map((i) => (
                  <tr key={i.tracking_id} className={picked.has(i.tracking_id) ? 'bg-blue-50/50' : ''}>
                    <td className="px-3 py-2 text-center">
                      <input type="checkbox" aria-label={`Select ${i.tracking_id}`} checked={picked.has(i.tracking_id)}
                        onChange={() => toggle(i.tracking_id)} className="w-4 h-4" />
                    </td>
                    <td className="px-3 py-2 font-mono text-xs">{i.tracking_id}</td>
                    <td className="px-3 py-2">{i.order_ref_number}</td>
                    <td className="px-3 py-2">{i.customer_name}</td>
                    <td className="px-3 py-2 text-gray-600">{formatWhen(i.at)}</td>
                    <td className="px-3 py-2 text-right tabular-nums">{rupees(i.cod)}</td>
                    <td className="px-3 py-2 text-right tabular-nums text-gray-500">−{rupees(i.charge)}</td>
                    <td className="px-3 py-2 text-right tabular-nums font-medium">{rupees(i.net)}</td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
          <div className="sticky bottom-0 mt-4 flex flex-wrap items-center justify-between gap-3 rounded-xl bg-white border border-gray-200 p-4 shadow-sm">
            <div className="text-sm text-gray-600">
              {picked.size} selected · <span className="text-gray-900 font-semibold tabular-nums">{rupees(total)}</span>
              {picked.size > 0 && <span className="text-gray-500"> (earlier return charges, if any, are taken from this)</span>}
            </div>
            {hasBank ? (
              <button onClick={request} disabled={!picked.size || busy}
                className="px-5 py-2.5 bg-blue-500 text-white font-medium rounded-xl hover:bg-blue-600 disabled:opacity-40 disabled:cursor-not-allowed">
                {busy ? 'Requesting…' : 'Request early payment'}
              </button>
            ) : (
              <button onClick={goBank} className="px-5 py-2.5 bg-amber-500 text-white font-medium rounded-xl hover:bg-amber-600">
                Add your bank account first
              </button>
            )}
          </div>
        </>
      )}
      {others.length > 0 && (
        <p className="text-sm text-gray-500 mt-5">
          {others.length} more order{others.length === 1 ? '' : 's'} (returns and prepaid deliveries, charge only) go into the next invoice.
        </p>
      )}
    </div>
  );
}

// ---------------------------------------------------------------- on the way

function OnTheWay({ getToken }) {
  const [rows, setRows] = useState(null);
  const [error, setError] = useState('');
  useEffect(() => {
    clientApi(getToken, 'payments/on-the-way').then(setRows).catch((e) => setError(e.message));
  }, [getToken]);
  if (error) return <p className="text-sm text-red-600">{error}</p>;
  if (!rows) return <p className="text-sm text-gray-500">Loading…</p>;
  if (!rows.length) return <p className="text-sm text-gray-500 py-8 text-center">No money on the way. Everything delivered has reached EasyShip.</p>;
  return (
    <div>
      <p className="text-sm text-gray-500 mb-4">
        Delivered orders whose cash is still on its way to EasyShip. Hubs send their cash every Monday and Thursday before the 5 PM invoice.
      </p>
      <div className="overflow-x-auto rounded-xl border border-gray-200">
        <table className="w-full text-sm">
          <thead className="bg-gray-50 text-gray-500 text-xs uppercase tracking-wide">
            <tr>
              <th className="text-left px-3 py-2">Tracking ID</th>
              <th className="text-left px-3 py-2">Order #</th>
              <th className="text-left px-3 py-2">Customer</th>
              <th className="text-left px-3 py-2">Delivered</th>
              <th className="text-right px-3 py-2">COD</th>
              <th className="text-left px-3 py-2">Where the money is</th>
            </tr>
          </thead>
          <tbody className="divide-y divide-gray-100">
            {rows.map((r) => (
              <tr key={r.tracking_id}>
                <td className="px-3 py-2 font-mono text-xs">{r.tracking_id}</td>
                <td className="px-3 py-2">{r.order_ref_number}</td>
                <td className="px-3 py-2">{r.customer_name}</td>
                <td className="px-3 py-2 text-gray-600">{formatWhen(r.delivered_at)}</td>
                <td className="px-3 py-2 text-right tabular-nums">{rupees(r.cod)}</td>
                <td className="px-3 py-2"><Chip cls={STAGE[r.stage]?.cls}>{STAGE[r.stage]?.label || r.stage}</Chip></td>
              </tr>
            ))}
          </tbody>
        </table>
      </div>
    </div>
  );
}

// ---------------------------------------------------------------- bank

function Bank({ getToken, bank, onSaved }) {
  const [form, setForm] = useState({ account_title: '', bank_name: '', account_number: '' });
  const [editing, setEditing] = useState(!bank);
  const [busy, setBusy] = useState(false);
  const [msg, setMsg] = useState(null);
  const save = async (e) => {
    e.preventDefault();
    setBusy(true);
    setMsg(null);
    try {
      await clientApi(getToken, 'payments/bank', { method: 'PUT', body: form });
      setMsg({ ok: 'Bank account saved. EasyShip pays your invoices to this account.' });
      setEditing(false);
      onSaved();
    } catch (err) {
      setMsg({ error: err.message });
    }
    setBusy(false);
  };
  const input = 'w-full px-3 py-2.5 bg-white border border-gray-200 rounded-xl text-sm focus:outline-none focus:border-blue-500 focus:ring-2 focus:ring-blue-500/20';
  return (
    <div className="max-w-lg">
      {msg?.ok && <div className="mb-4 rounded-xl bg-emerald-50 border border-emerald-200 p-3 text-sm text-emerald-800" role="status">{msg.ok}</div>}
      {bank && !editing ? (
        <div className="rounded-xl border border-gray-200 p-5">
          <div className="text-xs text-gray-500 uppercase tracking-wide">Payments go to</div>
          <div className="text-lg font-semibold text-gray-900 mt-1">{bank.account_title}</div>
          <div className="text-gray-600">{bank.bank_name} · {bank.account_number}</div>
          {bank.updated_at && <div className="text-xs text-gray-400 mt-2">Updated {formatWhen(bank.updated_at)}</div>}
          <button onClick={() => setEditing(true)} className="mt-4 px-4 py-2 text-sm bg-white border border-gray-200 rounded-xl hover:border-blue-400">
            Change bank account
          </button>
        </div>
      ) : (
        <form onSubmit={save} className="space-y-4">
          <div>
            <label htmlFor="b-title" className="block text-sm font-medium text-gray-700 mb-1">Account title</label>
            <input id="b-title" required minLength={2} maxLength={120} className={input} autoComplete="name"
              value={form.account_title} onChange={(e) => setForm({ ...form, account_title: e.target.value })} />
          </div>
          <div>
            <label htmlFor="b-bank" className="block text-sm font-medium text-gray-700 mb-1">Bank</label>
            <input id="b-bank" required minLength={2} maxLength={120} className={input} placeholder="e.g. Meezan Bank"
              value={form.bank_name} onChange={(e) => setForm({ ...form, bank_name: e.target.value })} />
          </div>
          <div>
            <label htmlFor="b-no" className="block text-sm font-medium text-gray-700 mb-1">Account number or IBAN</label>
            <input id="b-no" required minLength={6} maxLength={40} className={`${input} font-mono`} placeholder="PK36 MEZN 0001 2345 6789 0123"
              value={form.account_number} onChange={(e) => setForm({ ...form, account_number: e.target.value })} />
            <p className="text-xs text-gray-500 mt-1">For your safety, EasyShip may call you to confirm a new bank account before paying into it.</p>
          </div>
          {msg?.error && <p className="text-sm text-red-600" role="alert">{msg.error}</p>}
          <div className="flex gap-3">
            <button type="submit" disabled={busy} className="px-5 py-2.5 bg-blue-500 text-white font-medium rounded-xl hover:bg-blue-600 disabled:opacity-50">
              {busy ? 'Saving…' : 'Save bank account'}
            </button>
            {bank && <button type="button" onClick={() => setEditing(false)} className="px-4 py-2.5 text-sm text-gray-600">Cancel</button>}
          </div>
        </form>
      )}
    </div>
  );
}

// ---------------------------------------------------------------- page

export default function PaymentsPage() {
  const { getToken } = useAuth();
  const [s, setS] = useState(null);
  const [error, setError] = useState('');
  const [tab, setTab] = useState('invoices');
  const [nonce, setNonce] = useState(0);

  const load = useCallback(() => {
    clientApi(getToken, 'payments/summary').then(setS).catch((e) => setError(e.message));
  }, [getToken]);
  useEffect(load, [load]);
  const refresh = () => { load(); setNonce((n) => n + 1); };
  useEffect(() => {
    const t = new URLSearchParams(window.location.search).get('tab');
    if (TABS.some((x) => x.key === t)) setTab(t);
  }, []);

  return (
    <div>
      <div className="mb-6">
        <h1 className="text-2xl font-bold text-gray-900">Payments</h1>
        <p className="text-gray-500">Your COD money: what is on the way, what is ready, and every invoice</p>
      </div>

      {error && <div className="mb-6 rounded-xl bg-red-50 border border-red-200 p-4 text-sm text-red-700" role="alert">{error}</div>}

      {s && (
        <>
          <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-4 mb-4">
            <Tile label="Next invoice" value={rupees(Math.max(0, s.next_invoice_estimate))}
              note={day(s.next_cycle_at)} tone="text-blue-600" />
            <Tile label="To be paid" value={rupees(s.due.amount)}
              note={s.due.count ? `${s.due.count} invoice${s.due.count === 1 ? '' : 's'} with EasyShip Accounts` : 'Nothing pending'} />
            <Tile label="Money on the way" value={rupees(s.on_the_way.cod)}
              note={`${s.on_the_way.count} delivered order${s.on_the_way.count === 1 ? '' : 's'}`} />
            <Tile label="Paid in last 30 days" value={rupees(s.paid_30d)} tone="text-emerald-700" />
          </div>

          <div className="rounded-2xl bg-blue-50 border border-blue-100 text-blue-900/80 px-5 py-4 mb-6 grid gap-3 md:grid-cols-3 text-sm">
            <div><div className="text-blue-950 font-semibold">Invoices: Monday &amp; Thursday, 5 PM</div>For every order whose money has reached EasyShip.</div>
            <div><div className="text-blue-950 font-semibold">Early payment: tonight, 11 PM</div>Free. Pick orders already with EasyShip; request by 9 PM.</div>
            <div><div className="text-blue-950 font-semibold">{rupees(s.charge_per_parcel)} per parcel</div>One charge covers delivery and the return journey. Cancelled orders are free.</div>
          </div>

          {s.carried_balance < 0 && (
            <div className="mb-6 rounded-xl bg-amber-50 border border-amber-200 p-4 text-sm text-amber-900">
              Return charges of <b>{rupees(-s.carried_balance)}</b> are more than the money so far. They are taken from your next payment.
            </div>
          )}
          {!s.bank && (
            <div className="mb-6 rounded-xl bg-amber-50 border border-amber-200 p-4 text-sm text-amber-900 flex flex-wrap items-center justify-between gap-3">
              <span>Add your bank account so EasyShip can pay your invoices.</span>
              <button onClick={() => setTab('bank')} className="px-3 py-1.5 bg-amber-500 text-white rounded-lg text-sm font-medium">Add bank account</button>
            </div>
          )}
        </>
      )}

      <div className="bg-white rounded-2xl border border-gray-200">
        <div className="flex gap-1 border-b border-gray-200 px-4 overflow-x-auto" role="tablist">
          {TABS.map((t) => (
            <button key={t.key} role="tab" aria-selected={tab === t.key} onClick={() => setTab(t.key)}
              className={`px-4 py-3 text-sm font-medium border-b-2 -mb-px whitespace-nowrap ${tab === t.key ? 'border-blue-500 text-blue-600' : 'border-transparent text-gray-500 hover:text-gray-800'}`}>
              {t.label}
              {t.key === 'early' && s?.ready.early_eligible > 0 && (
                <span className="ml-2 inline-flex items-center justify-center min-w-[1.25rem] h-5 px-1.5 rounded-full bg-blue-500 text-white text-xs tabular-nums">{s.ready.early_eligible}</span>
              )}
            </button>
          ))}
        </div>
        <div className="p-5" key={`${tab}-${nonce}`}>
          {tab === 'invoices' && <Invoices getToken={getToken} />}
          {tab === 'early' && <Early getToken={getToken} hasBank={!!s?.bank} onRequested={refresh} goBank={() => setTab('bank')} />}
          {tab === 'way' && <OnTheWay getToken={getToken} />}
          {tab === 'bank' && s && <Bank getToken={getToken} bank={s.bank} onSaved={refresh} />}
        </div>
      </div>
    </div>
  );
}
