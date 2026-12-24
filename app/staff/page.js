'use client';

import { useCallback, useEffect, useMemo, useState } from 'react';
import { useRouter } from 'next/navigation';
import { onStaffChange, staffApi, staffSignOut } from '@/lib/staffAuth';

// EasyShip Accounts: every hub at a glance, sign-ups waiting for approval,
// and the whole team. Bank deposits from hub admins come here later.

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

function AddPerson({ hubs, onDone, onCancel }) {
  const [f, setF] = useState({ name: '', email: '', phone: '', role: 'admin', warehouse_id: '', password: '' });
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
      <h3 className="text-white font-bold text-lg">Add a person</h3>
      <p className="text-slate-400 text-sm">People you add are approved at once. Riders can also sign up in the app and wait for their hub admin.</p>
      {error && <div className="bg-red-500/10 border border-red-500/30 text-red-400 px-3 py-2 rounded-lg text-sm">{error}</div>}
      <div className="grid grid-cols-1 md:grid-cols-2 gap-3">
        <input className={input} placeholder="Full name" value={f.name} onChange={set('name')} required />
        <input className={input} type="email" placeholder="Login email" value={f.email} onChange={set('email')} required />
        <input className={input} placeholder="Mobile, e.g. 0300 1234567" value={f.phone} onChange={set('phone')} />
        <select className={input} value={f.role} onChange={set('role')}>
          <option value="admin">Hub admin</option>
          <option value="rider">Rider</option>
          <option value="accounts">Accounts (every hub)</option>
        </select>
        {f.role !== 'accounts' && (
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
  const [hubs, setHubs] = useState([]);
  const [staff, setStaff] = useState([]);
  const [error, setError] = useState('');
  const [notice, setNotice] = useState('');
  const [loading, setLoading] = useState(true);
  const [adding, setAdding] = useState(false);
  const [busyEmail, setBusyEmail] = useState('');
  const [filterHub, setFilterHub] = useState('all');
  const [search, setSearch] = useState('');

  const load = useCallback(async () => {
    try {
      const [o, s] = await Promise.all([staffApi('accounts/overview'), staffApi('admin/staff')]);
      setHubs(o);
      setStaff(s);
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
        if (m.role !== 'accounts' || m.status !== 'approved') {
          await staffSignOut();
          return router.replace('/staff/login');
        }
        setMe(m);
        load();
      } catch (e) {
        setError(e.message);
        setLoading(false);
      }
    }).then((u) => (unsub = u));
    return () => unsub();
  }, [router, load]);

  const totals = useMemo(() => {
    const t = { riders: 0, withRiders: 0, awaiting: 0, withAdmins: 0, pending: 0 };
    for (const h of hubs) {
      t.riders += h.riders;
      t.withRiders += h.cash.with_riders;
      t.awaiting += h.cash.awaiting_handover;
      t.withAdmins += h.cash.received_by_admins;
    }
    t.pending = staff.filter((p) => p.status === 'pending' && p.active).length;
    return t;
  }, [hubs, staff]);

  const pending = staff
    .filter((p) => p.status === 'pending' && p.active)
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
            <h1 className="text-xl font-bold text-white">Easyship<span className="text-emerald-500">.Accounts</span></h1>
            <p className="text-slate-400 text-xs">Every hub · {me?.email}</p>
          </div>
          <div className="flex items-center gap-2">
            <button onClick={load} className="px-3 py-2 rounded-lg text-sm text-slate-300 hover:bg-slate-800">Refresh</button>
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

        <section className="grid grid-cols-2 lg:grid-cols-5 gap-3">
          <Stat label="Waiting for approval" value={totals.pending} tone={totals.pending ? 'amber' : 'slate'} />
          <Stat label="Active riders" value={totals.riders} />
          <Stat label="Cash with riders" value={rs(totals.withRiders)} tone="sky" hint="Delivered, not handed over" />
          <Stat label="Handed over, not received" value={rs(totals.awaiting)} tone="violet" hint="Waiting for the admin's scan" />
          <Stat label="Received by hub admins" value={rs(totals.withAdmins)} tone="emerald" hint="Bank deposits come later" />
        </section>

        <section>
          <h2 className="text-white font-bold text-lg mb-3">Waiting for approval</h2>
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

        <section>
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
                </div>
              </div>
            ))}
          </div>
        </section>

        <section>
          <div className="flex flex-wrap items-center justify-between gap-3 mb-3">
            <h2 className="text-white font-bold text-lg">Team</h2>
            <div className="flex flex-wrap gap-2">
              <input className={`${input} w-56`} placeholder="Search name, email, phone" value={search} onChange={(e) => setSearch(e.target.value)} />
              <select className={`${input} w-40`} value={filterHub} onChange={(e) => setFilterHub(e.target.value)}>
                <option value="all">All hubs</option>
                {hubOptions.map((h) => <option key={h.id} value={String(h.id)}>{h.code}</option>)}
                <option value="none">No hub</option>
              </select>
              {!adding && (
                <button onClick={() => setAdding(true)} className="px-4 py-2 rounded-lg bg-emerald-600 hover:bg-emerald-500 text-white font-semibold">Add person</button>
              )}
            </div>
          </div>
          {adding && (
            <div className="mb-4">
              <AddPerson
                hubs={hubOptions}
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
                        {self || p.role === 'accounts' ? (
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
