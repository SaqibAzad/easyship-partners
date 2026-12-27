'use client';

import { Fragment, useCallback, useEffect, useMemo, useRef, useState } from 'react';
import { useRouter } from 'next/navigation';
import { onStaffChange, staffApi, staffSignOut } from '@/lib/staffAuth';
import StaffPayouts from '@/components/StaffPayouts';
import HubMoney from '@/components/HubMoney';
import HubRequests from '@/components/HubRequests';

// EasyShip Accounts: every hub at a glance, sign-ups waiting for approval,
// money hub admins send to EasyShip (approve or turn down), and the team.
// A hub admin sees their own hub: riders' cash, sending money to EasyShip,
// riders waiting for approval and their riders (the API limits them to it).

const rs = (n) => `Rs ${Math.round(Number(n) || 0).toLocaleString('en-PK')}`;
const ROLE = { rider: 'Rider', admin: 'Hub admin', accounts: 'Accounts' };

function Stat({ label, value, tone = 'slate', hint }) {
  const tones = {
    slate: 'text-white',
    amber: 'text-amber-400',
    sky: 'text-sky-400',
    emerald: 'text-emerald-400',
    violet: 'text-violet-400',
  };
  return (
    <div className="bg-slate-900 border border-slate-800 rounded-2xl p-5">
      <p className="text-slate-400 text-xs font-semibold uppercase tracking-wide">{label}</p>
      <p className={`text-2xl font-bold mt-1 tabular-nums ${tones[tone]}`}>{value}</p>
      {hint && <p className="text-slate-500 text-xs mt-1">{hint}</p>}
    </div>
  );
}

function Badge({ children, tone = 'slate' }) {
  const tones = {
    slate: 'bg-slate-700/60 text-slate-200',
    amber: 'bg-amber-500/15 text-amber-300',
    red: 'bg-red-500/15 text-red-300',
    emerald: 'bg-emerald-500/15 text-emerald-300',
    violet: 'bg-violet-500/15 text-violet-300',
    sky: 'bg-sky-500/15 text-sky-300',
  };
  return <span className={`inline-block px-2 py-0.5 rounded-md text-xs font-semibold ${tones[tone]}`}>{children}</span>;
}

const input =
  'w-full px-3 py-2 bg-slate-800 border border-slate-700 text-white placeholder-slate-500 rounded-lg focus:outline-none focus:border-emerald-500';

const when = (t) =>
  t ? new Date(t).toLocaleString('en-PK', { day: 'numeric', month: 'short', hour: 'numeric', minute: '2-digit' }) : '—';
const DEPOSIT = {
  submitted: ['Waiting', 'amber'],
  approved: ['Approved', 'emerald'],
  rejected: ['Not received', 'red'],
  cancelled: ['Cancelled by admin', 'slate'],
};

// Money a hub admin sent to EasyShip: everything they received from riders,
// cash and online. Approve once it is in EasyShip's account.
function Deposits({ deposits, onDone, onError }) {
  const [open, setOpen] = useState(null);
  const [detail, setDetail] = useState({});
  const [busy, setBusy] = useState(null);
  const waiting = deposits.filter((d) => d.status === 'submitted');
  const decided = deposits.filter((d) => d.status !== 'submitted').slice(0, 15);

  const toggle = async (d) => {
    if (open === d.id) return setOpen(null);
    setOpen(d.id);
    if (!detail[d.id]) {
      try {
        const full = await staffApi(`accounts/deposits/${d.id}`);
        setDetail((x) => ({ ...x, [d.id]: full }));
      } catch (e) {
        onError(e.message);
      }
    }
  };

  const decide = async (d, action) => {
    let body = {};
    if (action === 'approve') {
      if (!window.confirm(`Approve ${rs(d.amount)} from ${d.admin_name}?\n\nOnly approve once the full amount is in EasyShip's account.`)) return;
    } else {
      const reason = window.prompt(`What is wrong with ${rs(d.amount)} from ${d.admin_name}? They see this in the app, and the money goes back to them to send again.`);
      if (!reason || reason.trim().length < 3) return;
      body = { reason: reason.trim() };
    }
    setBusy(d.id);
    try {
      await staffApi(`accounts/deposits/${d.id}/${action}`, { method: 'POST', body });
      onDone(action === 'approve' ? `${rs(d.amount)} from ${d.admin_name} approved.` : `${rs(d.amount)} from ${d.admin_name} sent back.`);
    } catch (e) {
      onError(e.message);
    } finally {
      setBusy(null);
    }
  };

  const Handovers = ({ d }) => {
    const full = detail[d.id];
    if (!full) return <p className="text-slate-500 text-sm">Loading…</p>;
    return (
      <table className="w-full text-xs">
        <thead className="text-slate-500 text-left">
          <tr><th className="py-1 pr-3">Rider</th><th className="py-1 pr-3">Orders</th><th className="py-1 pr-3">Received</th><th className="py-1 pr-3 text-right">Cash</th><th className="py-1 pr-3 text-right">Online</th><th className="py-1 text-right">Total</th></tr>
        </thead>
        <tbody>
          {full.handovers.map((h) => (
            <tr key={h.id} className="border-t border-slate-800">
              <td className="py-1.5 pr-3 text-slate-200">{h.rider_name}</td>
              <td className="py-1.5 pr-3 tabular-nums">{h.parcel_count}</td>
              <td className="py-1.5 pr-3 text-slate-400">{when(h.received_at)}</td>
              <td className="py-1.5 pr-3 text-right tabular-nums">{rs(h.amount - h.online_amount)}</td>
              <td className="py-1.5 pr-3 text-right tabular-nums">{rs(h.online_amount)}</td>
              <td className="py-1.5 text-right tabular-nums text-white font-semibold">{rs(h.amount)}</td>
            </tr>
          ))}
        </tbody>
      </table>
    );
  };

  return (
    <section>
      <div className="flex items-baseline justify-between gap-3 mb-3">
        <h2 className="text-white font-bold text-lg">Money sent by hub admins</h2>
        {waiting.length > 0 && <p className="text-amber-300 text-sm tabular-nums">{waiting.length} waiting · {rs(waiting.reduce((a, d) => a + d.amount, 0))}</p>}
      </div>
      {waiting.length === 0 ? (
        <p className="text-slate-500 text-sm">Nothing waiting. When a hub admin sends the money they received from riders, it shows here for you to approve.</p>
      ) : (
        <div className="overflow-x-auto bg-slate-900 border border-amber-700/40 rounded-2xl">
          <table className="w-full text-sm">
            <thead className="text-slate-400 text-left">
              <tr>
                <th className="px-4 py-3">Hub admin</th><th className="px-4 py-3 text-right">Amount</th><th className="px-4 py-3">Slip / note</th>
                <th className="px-4 py-3">Sent</th><th className="px-4 py-3 text-right">Decision</th>
              </tr>
            </thead>
            <tbody>
              {waiting.map((d) => (
                <Fragment key={d.id}>
                  <tr className="border-t border-slate-800 align-top">
                    <td className="px-4 py-3"><p className="text-white font-semibold">{d.admin_name}</p><p className="text-slate-500 text-xs">{d.hub || 'No hub'}</p></td>
                    <td className="px-4 py-3 text-right">
                      <p className="text-white font-bold tabular-nums text-base">{rs(d.amount)}</p>
                      <button onClick={() => toggle(d)} className="text-emerald-400 hover:underline text-xs">
                        {d.handover_count} handover{d.handover_count === 1 ? '' : 's'} {open === d.id ? '▴' : '▾'}
                      </button>
                    </td>
                    <td className="px-4 py-3 text-slate-300">{d.reference || '—'}{d.note && <p className="text-slate-500 text-xs">{d.note}</p>}</td>
                    <td className="px-4 py-3 text-slate-400">{when(d.submitted_at)}</td>
                    <td className="px-4 py-3">
                      <div className="flex gap-2 justify-end">
                        <button disabled={busy === d.id} onClick={() => decide(d, 'reject')} className="px-3 py-1.5 rounded-lg text-red-300 hover:bg-red-500/10 disabled:opacity-50">Not received</button>
                        <button disabled={busy === d.id} onClick={() => decide(d, 'approve')} className="px-3 py-1.5 rounded-lg bg-emerald-600 hover:bg-emerald-500 text-white font-semibold disabled:opacity-50">Approve</button>
                      </div>
                    </td>
                  </tr>
                  {open === d.id && (
                    <tr className="bg-slate-950/40"><td colSpan={5} className="px-4 py-3"><Handovers d={d} /></td></tr>
                  )}
                </Fragment>
              ))}
            </tbody>
          </table>
        </div>
      )}
      {decided.length > 0 && (
        <details className="mt-3">
          <summary className="text-slate-400 text-sm cursor-pointer hover:text-slate-200">Recent decisions</summary>
          <div className="overflow-x-auto bg-slate-900 border border-slate-800 rounded-2xl mt-2">
            <table className="w-full text-sm">
              <tbody>
                {decided.map((d) => (
                  <tr key={d.id} className="border-t border-slate-800 first:border-0">
                    <td className="px-4 py-2"><span className="text-white">{d.admin_name}</span> <span className="text-slate-500 text-xs">{d.hub}</span></td>
                    <td className="px-4 py-2 text-right tabular-nums text-white">{rs(d.amount)}</td>
                    <td className="px-4 py-2"><Badge tone={DEPOSIT[d.status][1]}>{DEPOSIT[d.status][0]}</Badge></td>
                    <td className="px-4 py-2 text-slate-400 text-xs">{when(d.reviewed_at)}{d.reviewed_by ? ` · ${d.reviewed_by}` : ''}{d.review_note ? ` · ${d.review_note}` : ''}</td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        </details>
      )}
    </section>
  );
}

function AddPerson({ hubs, onDone, onCancel, hub = null }) {
  // hub: a hub admin adds riders to their own hub only.
  const [f, setF] = useState({ name: '', email: '', phone: '', role: hub ? 'rider' : 'admin', warehouse_id: hub ? String(hub) : '', password: '' });
  const [error, setError] = useState('');
  const [busy, setBusy] = useState(false);
  const set = (k) => (e) => setF({ ...f, [k]: e.target.value });

  const save = async (e) => {
    e.preventDefault();
    setError('');
    setBusy(true);
    try {
      const body = {
        name: f.name,
        email: f.email,
        role: f.role,
        phone: f.phone || null,
        warehouse_id: f.role === 'accounts' ? null : Number(f.warehouse_id) || null,
        ...(f.password ? { password: f.password } : {}),
      };
      const added = await staffApi('admin/staff', { method: 'POST', body });
      onDone(added);
    } catch (err) {
      setError(err.message);
    } finally {
      setBusy(false);
    }
  };

  return (
    <form onSubmit={save} className="bg-slate-900 border border-emerald-700/50 rounded-2xl p-5 space-y-3">
      <h3 className="text-white font-bold text-lg">{hub ? 'Add a rider' : 'Add a person'}</h3>
      <p className="text-slate-400 text-sm">People you add are approved at once. Riders can also sign up in the app and wait for their hub admin.</p>
      {error && <div className="bg-red-500/10 border border-red-500/30 text-red-400 px-3 py-2 rounded-lg text-sm">{error}</div>}
      <div className="grid grid-cols-1 md:grid-cols-2 gap-3">
        <input className={input} placeholder="Full name" value={f.name} onChange={set('name')} required />
        <input className={input} type="email" placeholder="Login email" value={f.email} onChange={set('email')} required />
        <input className={input} placeholder="Mobile, e.g. 0300 1234567" value={f.phone} onChange={set('phone')} />
        {!hub && (
          <select className={input} value={f.role} onChange={set('role')}>
            <option value="admin">Hub admin</option>
            <option value="rider">Rider</option>
            <option value="accounts">Accounts (every hub)</option>
          </select>
        )}
        {!hub && f.role !== 'accounts' && (
          <select className={input} value={f.warehouse_id} onChange={set('warehouse_id')} required>
            <option value="">Choose hub…</option>
            {hubs.map((h) => (
              <option key={h.id} value={h.id}>{h.code} · {h.name}</option>
            ))}
          </select>
        )}
        <input
          className={input}
          type="text"
          placeholder="Starting password (optional)"
          value={f.password}
          onChange={set('password')}
          autoComplete="new-password"
        />
      </div>
      <p className="text-slate-500 text-xs">A starting password creates their app login. Leave it empty if they already have one.</p>
      <div className="flex gap-2 justify-end">
        <button type="button" onClick={onCancel} className="px-4 py-2 rounded-lg text-slate-300 hover:bg-slate-800">Cancel</button>
        <button type="submit" disabled={busy} className="px-4 py-2 rounded-lg bg-emerald-600 hover:bg-emerald-500 text-white font-semibold disabled:opacity-50">
          {busy ? 'Adding…' : 'Add'}
        </button>
      </div>
    </form>
  );
}

export default function StaffDashboard() {
  const router = useRouter();
  const [me, setMe] = useState(null);
  const meRef = useRef(null);
  const [hubs, setHubs] = useState([]);
  const [staff, setStaff] = useState([]);
  const [deposits, setDeposits] = useState([]);
  const [hubMoney, setHubMoney] = useState({ summary: null, riders: [], waiting: [] });
  const [error, setError] = useState('');
  const [notice, setNotice] = useState('');
  const [loading, setLoading] = useState(true);
  const [adding, setAdding] = useState(false);
  const [busyEmail, setBusyEmail] = useState('');
  const [filterHub, setFilterHub] = useState('all');
  const [search, setSearch] = useState('');

  const load = useCallback(async (who) => {
    try {
      if ((who || meRef.current)?.role === 'admin') {
        const [s, summary, riders, waiting] = await Promise.all([
          staffApi('admin/staff'), staffApi('admin/deposits/summary'), staffApi('admin/cod/riders'),
          staffApi('admin/cod/handovers?status=submitted'),
        ]);
        setStaff(s);
        setHubMoney({ summary, riders, waiting });
        setError('');
        return;
      }
      const [o, s, d] = await Promise.all([
        staffApi('accounts/overview'), staffApi('admin/staff'), staffApi('accounts/deposits?status=all'),
      ]);
      setHubs(o);
      setStaff(s);
      setDeposits(d);
      setError('');
    } catch (e) {
      setError(e.message);
    } finally {
      setLoading(false);
    }
  }, []);

  useEffect(() => {
    let unsub = () => {};
    onStaffChange(async (user) => {
      if (!user) return router.replace('/staff/login');
      try {
        const m = await staffApi('rider/me');
        if (!['accounts', 'admin'].includes(m.role) || m.status !== 'approved' || m.active === false) {
          await staffSignOut();
          return router.replace('/staff/login');
        }
        meRef.current = m;
        setMe(m);
        load(m);
      } catch (e) {
        setError(e.message);
        setLoading(false);
      }
    }).then((u) => (unsub = u));
    return () => unsub();
  }, [router, load]);

  // Hub admins: new handovers show up without pressing Refresh.
  useEffect(() => {
    if (me?.role !== 'admin') return undefined;
    const t = setInterval(() => { if (document.visibilityState === 'visible') load(); }, 30000);
    return () => clearInterval(t);
  }, [me, load]);

  const totals = useMemo(() => {
    const t = { riders: 0, withRiders: 0, awaiting: 0, withAdmins: 0, sent: 0, pending: 0 };
    for (const h of hubs) {
      t.riders += h.riders;
      t.withRiders += h.cash.with_riders;
      t.awaiting += h.cash.awaiting_handover;
      t.withAdmins += h.cash.received_by_admins;
      t.sent += h.cash.submitted_to_accounts || 0;
    }
    t.pending = staff.filter((p) => p.status === 'pending' && p.active && (me?.role !== 'admin' || p.role === 'rider')).length;
    if (me?.role === 'admin') {
      const r = hubMoney.riders;
      t.riders = staff.filter((p) => p.role === 'rider' && p.active && p.status === 'approved').length;
      t.withRiders = r.reduce((a, x) => a + Number(x.pending_total || 0), 0);
      t.awaiting = hubMoney.waiting.reduce((a, x) => a + Number(x.amount || 0), 0);
      t.withAdmins = Number(hubMoney.summary?.holding?.amount || 0);
      t.sent = (hubMoney.summary?.deposits || []).filter((d) => d.status === 'submitted').reduce((a, d) => a + d.amount, 0);
    }
    return t;
  }, [hubs, staff, me, hubMoney]);

  const isHub = me?.role === 'admin';
  const pending = staff
    .filter((p) => p.status === 'pending' && p.active)
    .filter((p) => !isHub || p.role === 'rider') // only Accounts approves admins
    .sort((a, b) => (a.role === b.role ? 0 : a.role === 'admin' ? -1 : 1));

  const team = staff
    .filter((p) => p.status !== 'pending')
    .filter((p) => filterHub === 'all' || String(p.warehouse_id ?? 'none') === filterHub)
    .filter((p) => !search || `${p.name} ${p.email} ${p.phone || ''}`.toLowerCase().includes(search.toLowerCase()));

  const act = async (p, fn, done) => {
    setBusyEmail(p.email);
    setNotice('');
    try {
      await fn();
      setNotice(done);
      await load();
    } catch (e) {
      setError(e.message);
    } finally {
      setBusyEmail('');
    }
  };

  const approve = (p) =>
    act(p, () => staffApi(`admin/staff/${encodeURIComponent(p.email)}/approve`, { method: 'POST', body: {} }),
      `${p.name || p.email} approved.`);

  const reject = (p) => {
    const note = window.prompt(`Why are you turning down ${p.name || p.email}? They see this in the app.`);
    if (!note || !note.trim()) return;
    act(p, () => staffApi(`admin/staff/${encodeURIComponent(p.email)}/reject`, { method: 'POST', body: { note } }),
      `${p.name || p.email} turned down.`);
  };

  const update = (p, changes, done) =>
    act(p, () => staffApi(`admin/staff/${encodeURIComponent(p.email)}`, { method: 'PATCH', body: changes }), done);

  const hubOptions = hubs.filter((h) => h.id != null);

  if (loading) {
    return (
      <div className="min-h-screen flex items-center justify-center bg-slate-950">
        <div className="w-10 h-10 border-4 border-emerald-500 border-t-transparent rounded-full animate-spin"></div>
      </div>
    );
  }

  return (
    <div className="min-h-screen bg-slate-950 text-slate-200">
      <header className="border-b border-slate-800 bg-slate-900/60">
        <div className="max-w-7xl mx-auto px-4 py-4 flex items-center justify-between gap-4">
          <div>
            <h1 className="text-xl font-bold text-white">Easyship<span className="text-emerald-500">{isHub ? '.Hub' : '.Accounts'}</span></h1>
            <p className="text-slate-400 text-xs">{isHub ? `${me?.warehouse_code || 'Your'} hub` : 'Every hub'} · {me?.email}</p>
          </div>
          <div className="flex items-center gap-2">
            <button onClick={() => load()} className="px-3 py-2 rounded-lg text-sm text-slate-300 hover:bg-slate-800">Refresh</button>
            <button
              onClick={async () => { await staffSignOut(); router.replace('/staff/login'); }}
              className="px-3 py-2 rounded-lg text-sm bg-slate-800 hover:bg-slate-700 text-white"
            >
              Sign out
            </button>
          </div>
        </div>
      </header>

      <main className="max-w-7xl mx-auto px-4 py-6 space-y-8">
        {error && <div className="bg-red-500/10 border border-red-500/30 text-red-300 px-4 py-3 rounded-xl text-sm">{error}</div>}
        {notice && <div className="bg-emerald-500/10 border border-emerald-500/30 text-emerald-300 px-4 py-3 rounded-xl text-sm">{notice}</div>}

        {isHub ? (
        <section className="grid grid-cols-2 md:grid-cols-3 xl:grid-cols-6 gap-3">
          <Stat label="Riders waiting" value={totals.pending} tone={totals.pending ? 'amber' : 'slate'} hint="For your approval" />
          <Stat label="Active riders" value={totals.riders} />
          <Stat label="Cash with riders" value={rs(totals.withRiders)} tone="sky" hint="Delivered, not handed over" />
          <Stat label="Waiting for your scan" value={rs(totals.awaiting)} tone="violet" hint="Scan in the app to receive" />
          <Stat label="With you to send" value={rs(totals.withAdmins)} tone="emerald" hint="Send to EasyShip below" />
          <Stat label="Sent to Accounts" value={rs(totals.sent)} tone={totals.sent ? 'amber' : 'slate'} hint="Waiting for approval" />
        </section>
        ) : (
        <section className="grid grid-cols-2 md:grid-cols-3 xl:grid-cols-6 gap-3">
          <Stat label="Waiting for approval" value={totals.pending} tone={totals.pending ? 'amber' : 'slate'} />
          <Stat label="Active riders" value={totals.riders} />
          <Stat label="Cash with riders" value={rs(totals.withRiders)} tone="sky" hint="Delivered, not handed over" />
          <Stat label="Handed over, not received" value={rs(totals.awaiting)} tone="violet" hint="Waiting for the admin's scan" />
          <Stat label="With hub admins" value={rs(totals.withAdmins)} tone="emerald" hint="Received, not sent to EasyShip" />
          <Stat label="Sent, waiting for you" value={rs(totals.sent)} tone={totals.sent ? 'amber' : 'slate'} hint="Approve below once it arrives" />
        </section>
        )}

        {isHub && (
          <HubMoney
            summary={hubMoney.summary}
            riders={hubMoney.riders}
            waiting={hubMoney.waiting}
            me={me}
            onDone={(msg) => { if (msg) { setNotice(msg); setError(''); } load(); }}
            onError={setError}
          />
        )}

        <HubRequests onError={setError} />

        {!isHub && <>
        <Deposits
          deposits={deposits}
          onDone={(msg) => { setNotice(msg); setError(''); load(); }}
          onError={setError}
        />

        <StaffPayouts
          hubs={hubs}
          onDone={(msg) => { setNotice(msg); setError(''); }}
          onError={setError}
        />
        </>}

        <section>
          <h2 className="text-white font-bold text-lg mb-3">{isHub ? 'Riders waiting for approval' : 'Waiting for approval'}</h2>
          {pending.length === 0 ? (
            <p className="text-slate-500 text-sm">Nobody is waiting. Riders are usually approved by their hub admin in the app; hub admins appear here.</p>
          ) : (
            <div className="overflow-x-auto bg-slate-900 border border-slate-800 rounded-2xl">
              <table className="w-full text-sm">
                <thead className="text-slate-400 text-left">
                  <tr>
                    <th className="px-4 py-3">Name</th><th className="px-4 py-3">Wants</th><th className="px-4 py-3">Hub</th>
                    <th className="px-4 py-3">Phone</th><th className="px-4 py-3">Asked</th><th className="px-4 py-3 text-right">Decision</th>
                  </tr>
                </thead>
                <tbody>
                  {pending.map((p) => (
                    <tr key={p.email} className="border-t border-slate-800">
                      <td className="px-4 py-3"><p className="text-white font-semibold">{p.name}</p><p className="text-slate-500 text-xs">{p.email}</p></td>
                      <td className="px-4 py-3"><Badge tone={p.role === 'admin' ? 'violet' : 'sky'}>{ROLE[p.role]}</Badge></td>
                      <td className="px-4 py-3">{p.warehouse_code}</td>
                      <td className="px-4 py-3 tabular-nums">{p.phone || '—'}</td>
                      <td className="px-4 py-3 text-slate-400">{p.created_at ? new Date(p.created_at).toLocaleDateString('en-PK') : '—'}</td>
                      <td className="px-4 py-3">
                        <div className="flex gap-2 justify-end">
                          <button disabled={busyEmail === p.email} onClick={() => reject(p)} className="px-3 py-1.5 rounded-lg text-red-300 hover:bg-red-500/10 disabled:opacity-50">Turn down</button>
                          <button disabled={busyEmail === p.email} onClick={() => approve(p)} className="px-3 py-1.5 rounded-lg bg-emerald-600 hover:bg-emerald-500 text-white font-semibold disabled:opacity-50">Approve</button>
                        </div>
                      </td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>
          )}
        </section>

        {!isHub && <section>
          <h2 className="text-white font-bold text-lg mb-3">Hubs</h2>
          <div className="grid grid-cols-1 md:grid-cols-2 xl:grid-cols-3 gap-4">
            {hubs.map((h) => (
              <div key={h.id ?? 'none'} className="bg-slate-900 border border-slate-800 rounded-2xl p-5">
                <div className="flex items-start justify-between">
                  <div>
                    <p className="text-white font-bold text-lg">{h.code} <span className="text-slate-400 font-normal text-sm">· {h.name}</span></p>
                    <p className="text-slate-500 text-xs">{h.cities.join(', ') || 'No cities'}</p>
                  </div>
                  {(h.pending_riders + h.pending_admins) > 0 && <Badge tone="amber">{h.pending_riders + h.pending_admins} waiting</Badge>}
                </div>
                <div className="mt-3">
                  <p className="text-slate-400 text-xs font-semibold uppercase">Admins</p>
                  {h.admins.length === 0 ? (
                    <p className="text-amber-400 text-sm">No admin yet</p>
                  ) : (
                    h.admins.map((a) => (
                      <p key={a.email} className="text-sm">
                        {a.name || a.email}{' '}
                        {a.status !== 'approved' && <Badge tone="amber">{a.status}</Badge>}
                        {!a.active && <Badge tone="red">access off</Badge>}
                      </p>
                    ))
                  )}
                </div>
                <div className="mt-3 grid grid-cols-2 gap-2 text-sm">
                  <div><p className="text-slate-500 text-xs">Riders</p><p className="text-white font-semibold">{h.riders}</p></div>
                  <div><p className="text-slate-500 text-xs">With riders</p><p className="text-sky-400 font-semibold tabular-nums">{rs(h.cash.with_riders)}</p></div>
                  <div><p className="text-slate-500 text-xs">Not yet received</p><p className="text-violet-400 font-semibold tabular-nums">{rs(h.cash.awaiting_handover)}</p></div>
                  <div><p className="text-slate-500 text-xs">With admins</p><p className="text-emerald-400 font-semibold tabular-nums">{rs(h.cash.received_by_admins)}</p></div>
                  <div><p className="text-slate-500 text-xs">Sent to you</p><p className="text-amber-400 font-semibold tabular-nums">{rs(h.cash.submitted_to_accounts)}</p></div>
                  <div><p className="text-slate-500 text-xs">With EasyShip</p><p className="text-white font-semibold tabular-nums">{rs(h.cash.deposited)}</p></div>
                </div>
              </div>
            ))}
          </div>
        </section>}

        <section>
          <div className="flex flex-wrap items-center justify-between gap-3 mb-3">
            <h2 className="text-white font-bold text-lg">{isHub ? 'Your riders' : 'Team'}</h2>
            <div className="flex flex-wrap gap-2">
              <input className={`${input} w-56`} placeholder="Search name, email, phone" value={search} onChange={(e) => setSearch(e.target.value)} />
              {!isHub && <select className={`${input} w-40`} value={filterHub} onChange={(e) => setFilterHub(e.target.value)}>
                <option value="all">All hubs</option>
                {hubOptions.map((h) => <option key={h.id} value={String(h.id)}>{h.code}</option>)}
                <option value="none">No hub</option>
              </select>}
              {!adding && (
                <button onClick={() => setAdding(true)} className="px-4 py-2 rounded-lg bg-emerald-600 hover:bg-emerald-500 text-white font-semibold">{isHub ? 'Add rider' : 'Add person'}</button>
              )}
            </div>
          </div>
          {adding && (
            <div className="mb-4">
              <AddPerson
                hubs={hubOptions}
                hub={isHub ? me?.warehouse_id : null}
                onCancel={() => setAdding(false)}
                onDone={(p) => { setAdding(false); setNotice(`${p.name} added${p.login === 'created' ? ' with a new login' : ''}.`); load(); }}
              />
            </div>
          )}
          <div className="overflow-x-auto bg-slate-900 border border-slate-800 rounded-2xl">
            <table className="w-full text-sm">
              <thead className="text-slate-400 text-left">
                <tr>
                  <th className="px-4 py-3">Name</th><th className="px-4 py-3">Role</th><th className="px-4 py-3">Hub</th>
                  <th className="px-4 py-3">Phone</th><th className="px-4 py-3">Status</th><th className="px-4 py-3 text-right">Access</th>
                </tr>
              </thead>
              <tbody>
                {team.map((p) => {
                  const self = p.email === me?.email;
                  return (
                    <tr key={p.email} className="border-t border-slate-800">
                      <td className="px-4 py-3"><p className={`font-semibold ${p.active ? 'text-white' : 'text-slate-500 line-through'}`}>{p.name}</p><p className="text-slate-500 text-xs">{p.email}</p></td>
                      <td className="px-4 py-3">
                        {self || isHub || p.role === 'accounts' ? (
                          <Badge tone="emerald">{ROLE[p.role]}</Badge>
                        ) : (
                          <select
                            aria-label={`Role of ${p.name}`}
                            className="bg-slate-800 border border-slate-700 rounded-md px-2 py-1"
                            value={p.role}
                            disabled={busyEmail === p.email}
                            onChange={(e) => update(p, { role: e.target.value }, `${p.name} is now ${ROLE[e.target.value]}.`)}
                          >
                            <option value="rider">Rider</option>
                            <option value="admin">Hub admin</option>
                          </select>
                        )}
                      </td>
                      <td className="px-4 py-3">
                        {p.role === 'accounts' ? (
                          <span className="text-slate-400">All hubs</span>
                        ) : isHub ? (
                          <span className="text-slate-300">{p.warehouse_code}</span>
                        ) : (
                          <select
                            aria-label={`Hub of ${p.name}`}
                            className="bg-slate-800 border border-slate-700 rounded-md px-2 py-1"
                            value={p.warehouse_id ?? ''}
                            disabled={busyEmail === p.email}
                            onChange={(e) => update(p, { warehouse_id: Number(e.target.value) }, `${p.name} moved.`)}
                          >
                            {p.warehouse_id == null && <option value="">—</option>}
                            {hubOptions.map((h) => <option key={h.id} value={h.id}>{h.code}</option>)}
                          </select>
                        )}
                      </td>
                      <td className="px-4 py-3 tabular-nums">{p.phone || '—'}</td>
                      <td className="px-4 py-3">
                        {p.status === 'rejected'
                          ? <span title={p.review_note || ''}><Badge tone="red">Turned down</Badge></span>
                          : <Badge tone="emerald">Approved</Badge>}
                      </td>
                      <td className="px-4 py-3 text-right">
                        {self ? (
                          <span className="text-slate-500 text-xs">You</span>
                        ) : isHub && p.role !== 'rider' ? (
                          <span className="text-slate-500 text-xs">Accounts manages admins</span>
                        ) : (
                          <button
                            disabled={busyEmail === p.email}
                            onClick={() => update(p, { active: !p.active }, `${p.name}: access ${p.active ? 'turned off' : 'turned on'}.`)}
                            className={`px-3 py-1.5 rounded-lg text-xs font-semibold disabled:opacity-50 ${p.active ? 'text-red-300 hover:bg-red-500/10' : 'bg-emerald-600 text-white hover:bg-emerald-500'}`}
                          >
                            {p.active ? 'Turn off' : 'Turn on'}
                          </button>
                        )}
                      </td>
                    </tr>
                  );
                })}
                {team.length === 0 && (
                  <tr><td colSpan={6} className="px-4 py-6 text-center text-slate-500">No one matches.</td></tr>
                )}
              </tbody>
            </table>
          </div>
        </section>
      </main>
    </div>
  );
}
