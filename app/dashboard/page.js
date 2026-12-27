'use client';

// ============================================
// OVERVIEW (/dashboard)
// ============================================
// Where the parcels booked in the period are now, delivery and return rates,
// cities, how each customer-check group turned out, parcels by booking day and
// why deliveries fail. Refreshes every minute.
// ============================================

import { useCallback, useEffect, useState } from 'react';
import Link from 'next/link';
import { useAuth } from '@/contexts/AuthContext';
import { clientApi, rupees } from '@/lib/clientApi';
import { CHECK_LEVELS } from '@/components/TrustBadge';

const REFRESH_MS = 60000;

// Dates are Pakistan days, as YYYY-MM-DD.
function pktDay(offsetDays = 0) {
  const d = new Date(Date.now() + offsetDays * 86400000);
  return new Intl.DateTimeFormat('en-CA', { timeZone: 'Asia/Karachi' }).format(d);
}

function presetRange(key) {
  const today = pktDay();
  switch (key) {
    case 'today': return [today, today];
    case 'yesterday': return [pktDay(-1), pktDay(-1)];
    case '7d': return [pktDay(-6), today];
    case '30d': return [pktDay(-29), today];
    case 'month': return [`${today.slice(0, 8)}01`, today];
    case 'lastmonth': {
      const [y, m] = today.split('-').map(Number);
      const first = new Date(Date.UTC(m === 1 ? y - 1 : y, (m + 10) % 12, 1));
      const last = new Date(Date.UTC(y, m - 1, 0));
      return [first.toISOString().slice(0, 10), last.toISOString().slice(0, 10)];
    }
    default: return null;
  }
}

const PRESETS = [
  ['today', 'Today'], ['yesterday', 'Yesterday'], ['7d', 'Last 7 days'], ['30d', 'Last 30 days'],
  ['month', 'This month'], ['lastmonth', 'Last month'], ['custom', 'Custom'],
];

function rangeLabel(start, end) {
  const f = (iso) => new Date(`${iso}T00:00:00`).toLocaleDateString('en-PK', { day: 'numeric', month: 'short', year: 'numeric' });
  return start === end ? f(start) : `${f(start)} – ${f(end)}`;
}

const DATE_IC = 'px-3 py-1.5 bg-white border border-gray-200 rounded-lg text-sm focus:outline-none focus:border-blue-500 focus:ring-2 focus:ring-blue-500/20';

function DateFilter({ preset, start, end, onChange }) {
  const today = pktDay();
  const pick = (key) => {
    if (key === 'custom') onChange({ preset: 'custom', start, end });
    else {
      const [s, e] = presetRange(key);
      onChange({ preset: key, start: s, end: e });
    }
  };
  return (
    <div className="flex flex-wrap items-center gap-2">
      <div className="inline-flex flex-wrap bg-white border border-gray-200 rounded-xl p-1" role="group" aria-label="Date range">
        {PRESETS.map(([k, label]) => (
          <button key={k} onClick={() => pick(k)} aria-pressed={preset === k}
            className={`px-3 py-1.5 text-sm font-medium rounded-lg ${preset === k ? 'bg-blue-600 text-white' : 'text-gray-600 hover:bg-gray-50'}`}>
            {label}
          </button>
        ))}
      </div>
      {preset === 'custom' && (
        <div className="flex items-center gap-2">
          <label className="text-sm text-gray-600">
            <span className="sr-only">From</span>
            <input type="date" className={DATE_IC} value={start} max={end || today}
              onChange={(e) => e.target.value && onChange({ preset, start: e.target.value, end })} />
          </label>
          <span className="text-gray-400 text-sm">to</span>
          <label className="text-sm text-gray-600">
            <span className="sr-only">To</span>
            <input type="date" className={DATE_IC} value={end} min={start} max={today}
              onChange={(e) => e.target.value && onChange({ preset, start, end: e.target.value })} />
          </label>
        </div>
      )}
    </div>
  );
}

// Outcome colours (validated as a set; yellow is below 3:1, so the chart has
// a legend, tooltips and a table view).

// Bars in "Why deliveries failed" (one hue: magnitude only).
const REASON_BAR = '#257de0';

function Tile({ label, value, sub, accent }) {
  return (
    <div className="bg-white rounded-2xl border border-gray-200 p-4">
      <div className="flex items-center gap-2">
        {accent && <span className="w-2.5 h-2.5 rounded-full" style={{ background: accent }} aria-hidden="true" />}
        <p className="text-xs font-medium text-gray-500">{label}</p>
      </div>
      <p className="text-2xl font-bold text-gray-900 mt-1 tabular-nums">{value}</p>
      {sub && <p className="text-xs text-gray-500 mt-0.5">{sub}</p>}
    </div>
  );
}

function shortDay(iso) {
  return new Date(`${iso}T00:00:00`).toLocaleDateString('en-PK', { day: 'numeric', month: 'short' });
}

// One bar per booking day: the parcels booked that day, stacked by where they
// are now (same colours as the split above). Finished outcomes sit on the
// baseline so days compare easily; this order was validated as an adjacent set.
const STACK = ['delivered', 'returned', 'cancelled', 'attempted', 'out_for_delivery', 'in_transit'];

function OutcomeChart({ trend }) {
  const [hover, setHover] = useState(null);
  const W = 720, H = 220, L = 36, B = 24, T = 8;
  const max = Math.max(4, ...trend.map((d) => d.booked));
  const step = (W - L) / Math.max(trend.length, 1);
  const bw = Math.max(1, Math.min(28, step - (step > 6 ? 4 : 1)));
  const y = (v) => T + (H - T - B) * (1 - v / max);
  const ticks = [0, Math.round(max / 2), max];
  const every = Math.ceil(trend.length / 8);
  const seg = (k) => SPLIT.find((s) => s.key === k);

  return (
    <div className="relative">
      <svg viewBox={`0 0 ${W} ${H}`} className="w-full h-auto" role="img"
        aria-label="Parcels booked each day, split by where they are now">
        {ticks.map((t) => (
          <g key={t}>
            <line x1={L} x2={W} y1={y(t)} y2={y(t)} stroke="#e5e7eb" strokeWidth="1" />
            <text x={L - 6} y={y(t) + 4} textAnchor="end" fontSize="11" fill="#6b7280">{t}</text>
          </g>
        ))}
        {trend.map((d, i) => {
          const x = L + i * step + (step - bw) / 2;
          let base = 0;
          const segs = STACK.map((k) => {
            const v = d[k] || 0;
            const top = base + v;
            const r = v > 0 ? (
              <rect key={k} x={x} width={bw} y={y(top) + (base > 0 ? 1 : 0)}
                height={Math.max(0, y(base) - y(top) - (base > 0 ? 2 : 0))} rx="2" fill={seg(k).color}
                opacity={hover != null && hover !== i ? 0.55 : 1} />
            ) : null;
            base = top;
            return r;
          });
          return (
            <g key={d.day}>
              {segs}
              {i % every === 0 && (
                <text x={x + bw / 2} y={H - 6} textAnchor="middle" fontSize="11" fill="#6b7280">{shortDay(d.day)}</text>
              )}
              <rect x={L + i * step} y={0} width={step} height={H - B} fill="transparent"
                onMouseEnter={() => setHover(i)} onMouseLeave={() => setHover(null)} />
            </g>
          );
        })}
      </svg>
      {hover != null && trend[hover] && (
        <div className="absolute top-0 pointer-events-none bg-slate-900 text-white text-xs rounded-lg px-3 py-2 shadow-lg"
          style={{ left: `${Math.min(78, (100 * (hover + 0.5)) / trend.length)}%` }}>
          <p className="font-semibold mb-1">Booked {shortDay(trend[hover].day)}: {trend[hover].booked}</p>
          {[...STACK].reverse().filter((k) => trend[hover][k] > 0).map((k) => (
            <p key={k} className="flex items-center gap-1.5">
              <span className="w-2 h-2 rounded-sm" style={{ background: seg(k).color }} aria-hidden="true" />
              {seg(k).label}: {trend[hover][k]}
            </p>
          ))}
        </div>
      )}
      <div className="flex flex-wrap gap-4 mt-2 text-xs text-gray-600">
        {SPLIT.map((s) => (
          <span key={s.key} className="inline-flex items-center gap-1.5">
            <span className="w-3 h-3 rounded-sm" style={{ background: s.color }} aria-hidden="true" />
            {s.label}
          </span>
        ))}
      </div>
    </div>
  );
}

// Parcels booked in the period, split by where they are now. Adds up to the
// booked total. Colours validated as an adjacent set in this order; cancelled
// is neutral grey. Every segment is also a labelled tile with its count.
const SPLIT = [
  { key: 'in_transit', label: 'In transit', color: '#00b894', hint: 'booked, picked or at the warehouse' },
  { key: 'out_for_delivery', label: 'Out for delivery', color: '#257de0', hint: 'with a rider' },
  { key: 'attempted', label: 'Attempted', color: '#f2a600', hint: 'waiting for another try' },
  { key: 'delivered', label: 'Delivered', color: '#008a17' },
  { key: 'returned', label: 'Returned', color: '#ec4647' },
  { key: 'cancelled', label: 'Cancelled', color: '#9ca3af' },
];

function StatusSplit({ w }) {
  const [hover, setHover] = useState(null);
  const value = (k) => (k === 'returned' ? w.returned + w.returning : w[k]);
  const total = w.booked;
  const pct = (n) => (total ? Math.round((1000 * n) / total) / 10 : 0);
  if (!total) return <p className="text-sm text-gray-500 mt-3">No parcels booked in this period.</p>;
  return (
    <div className="mt-4">
      <div className="flex h-4 w-full gap-0.5 rounded-full overflow-hidden" role="img"
        aria-label={SPLIT.map((s) => `${s.label} ${value(s.key)}`).join(', ')}>
        {SPLIT.filter((s) => value(s.key) > 0).map((s) => (
          <div key={s.key} style={{ width: `${(100 * value(s.key)) / total}%`, background: s.color, minWidth: 3 }}
            className={`transition-opacity ${hover && hover !== s.key ? 'opacity-40' : ''}`}
            title={`${s.label}: ${value(s.key).toLocaleString()} (${pct(value(s.key))}%)`}
            onMouseEnter={() => setHover(s.key)} onMouseLeave={() => setHover(null)} />
        ))}
      </div>
      <div className="mt-4 grid grid-cols-2 sm:grid-cols-3 lg:grid-cols-6 gap-3">
        {SPLIT.map((s) => (
          <div key={s.key} onMouseEnter={() => setHover(s.key)} onMouseLeave={() => setHover(null)}
            className={`rounded-xl border p-3 transition-colors ${hover === s.key ? 'border-gray-400' : 'border-gray-200'}`}>
            <div className="flex items-center gap-1.5">
              <span className="w-2.5 h-2.5 rounded-sm" style={{ background: s.color }} aria-hidden="true" />
              <span className="text-xs font-medium text-gray-600">{s.label}</span>
            </div>
            <p className="text-xl font-bold text-gray-900 tabular-nums mt-1">{value(s.key).toLocaleString()}</p>
            <p className="text-xs text-gray-500 tabular-nums">
              {pct(value(s.key))}%
              {s.key === 'returned' && w.returning > 0 ? ` · ${w.returning.toLocaleString()} on the way back` : s.hint ? ` · ${s.hint}` : ''}
            </p>
          </div>
        ))}
      </div>
    </div>
  );
}

// How the client's own parcels turned out, by the customer check they got.
// Totals per group only: never a single customer's history.
function CustomerCheck({ oc }) {
  const rate = (l) => {
    const done = l.delivered + l.returned;
    return done ? Math.round((1000 * l.delivered) / done) / 10 : null;
  };
  const rows = CHECK_LEVELS.map((l) => ({ ...l, ...(oc.levels[l.key] || { booked: 0, delivered: 0, returned: 0, open: 0 }) }));
  return (
    <section className="bg-white rounded-2xl border border-gray-200 p-5">
      <div className="flex flex-wrap items-baseline justify-between gap-2 mb-3">
        <div>
          <h2 className="font-semibold text-gray-900">Customer check</h2>
          <p className="text-xs text-gray-500">
            Each order is checked against the customer&apos;s delivery history across EasyShip. How your orders in this period turned out, by group.
          </p>
        </div>
      </div>
      <div className="overflow-x-auto">
        <table className="w-full text-sm">
          <thead>
            <tr className="text-left text-gray-500 text-xs">
              <th className="pb-2 font-medium">Customer</th><th className="pb-2 font-medium text-right">Booked</th>
              <th className="pb-2 font-medium text-right">Delivered</th><th className="pb-2 font-medium text-right">Returned</th>
              <th className="pb-2 font-medium text-right">Open</th><th className="pb-2 font-medium text-right">Success</th>
              <th className="pb-2" />
            </tr>
          </thead>
          <tbody className="tabular-nums">
            {rows.map((l) => (
              <tr key={l.key} className="border-t border-gray-100">
                <td className="py-2">
                  <span className="inline-flex items-center gap-2 font-medium text-gray-900">
                    <span className={`w-2.5 h-2.5 rounded-full ${l.dot}`} aria-hidden="true" />{l.label}
                  </span>
                  <span className="block text-xs text-gray-500 font-normal">{l.hint}</span>
                </td>
                <td className="py-2 text-right">{l.booked.toLocaleString()}</td>
                <td className="py-2 text-right">{l.delivered.toLocaleString()}</td>
                <td className="py-2 text-right">{l.returned.toLocaleString()}</td>
                <td className="py-2 text-right">{l.open.toLocaleString()}</td>
                <td className="py-2 text-right font-semibold"><Rate value={rate(l)} /></td>
                <td className="py-2 text-right whitespace-nowrap">
                  {l.booked > 0 && (
                    <Link href={`/dashboard/orders?flag=${l.key}`} className="text-blue-600 text-xs font-medium hover:underline">
                      View orders →
                    </Link>
                  )}
                </td>
              </tr>
            ))}
          </tbody>
        </table>
      </div>
      <p className="text-xs text-gray-500 mt-2">Success is delivered out of delivered and returned. Open orders are still on their way.</p>
    </section>
  );
}

function Rate({ value }) {
  if (value == null) return <span className="text-gray-400">—</span>;
  return <span className="tabular-nums">{value}%</span>;
}

export default function OverviewPage() {
  const { getToken } = useAuth();
  const [range, setRange] = useState(() => {
    const [start, end] = presetRange('30d');
    return { preset: '30d', start, end };
  });
  const [data, setData] = useState(null);
  const [error, setError] = useState(null);
  const [showTable, setShowTable] = useState(false);

  const load = useCallback(async () => {
    try {
      setData(await clientApi(getToken, `dashboard?start=${range.start}&end=${range.end}`));
      setError(null);
    } catch (err) {
      setError(err.message);
    }
  }, [getToken, range.start, range.end]);

  useEffect(() => {
    load();
    const t = setInterval(load, REFRESH_MS);
    return () => clearInterval(t);
  }, [load]);

  const w = data?.window;
  const maxReason = Math.max(1, ...(data?.attempt_reasons || []).map((r) => r.count));

  return (
    <div className="space-y-6">
      <div className="flex flex-wrap items-end justify-between gap-4">
        <div>
          <h1 className="text-2xl font-bold text-gray-900">Overview</h1>
          <p className="text-gray-500 text-sm">
            Your parcels at a glance{data && ` · updated ${new Date(data.generated_at).toLocaleTimeString('en-PK', { hour: '2-digit', minute: '2-digit' })}`}
          </p>
        </div>
        <DateFilter {...range} onChange={setRange} />
      </div>

      {error && <div className="bg-red-50 text-red-700 px-4 py-3 rounded-xl text-sm">{error}</div>}
      {!data && !error && (
        <div className="grid grid-cols-2 md:grid-cols-5 gap-3">
          {[...Array(10)].map((_, i) => <div key={i} className="h-24 bg-white border border-gray-200 rounded-2xl animate-pulse" />)}
        </div>
      )}

      {data && (
        <>
          {data.live.attempted > 0 && (
            <Link href="/dashboard/attempts"
              className="flex items-center justify-between gap-4 bg-amber-50 border border-amber-200 rounded-2xl px-5 py-4 hover:bg-amber-100/60 transition-colors">
              <div>
                <p className="font-semibold text-amber-900">
                  {data.live.attempted} parcel{data.live.attempted > 1 ? 's' : ''} could not be delivered
                </p>
                <p className="text-sm text-amber-800">See the rider&apos;s calls and location, then tell us to try again, fix the address, or return.</p>
              </div>
              <span className="shrink-0 px-4 py-2 bg-amber-600 text-white text-sm font-semibold rounded-xl">Review</span>
            </Link>
          )}

          <section className="bg-white rounded-2xl border border-gray-200 p-5">
            <div className="flex flex-wrap items-baseline justify-between gap-2">
              <h2 className="font-semibold text-gray-900">
                Where your {w.booked.toLocaleString()} parcels are now
              </h2>
              <p className="text-sm text-gray-500">Booked {rangeLabel(data.start, data.end)}</p>
            </div>
            <StatusSplit w={w} />
          </section>

          <section>
            <div className="grid grid-cols-2 md:grid-cols-4 gap-3">
              <Tile label="Delivery rate" value={<Rate value={data.delivery_rate} />} sub="of finished parcels" />
              <Tile label="Return rate" value={<Rate value={data.return_rate} />} sub="of finished parcels" />
              <Tile label="Days to deliver" value={data.avg_days_to_deliver ?? '—'} sub="average, booking to delivery" />
              <Tile label="COD delivered" value={rupees(w.cod_delivered)} sub="cash on delivery of delivered parcels" />
            </div>
            <p className="text-xs text-gray-500 mt-2">
              Finished means delivered, returned or on the way back. {data.live.out_for_delivery} parcels are with riders right now.
            </p>
          </section>

          {data.order_checks?.checked > 0 && <CustomerCheck oc={data.order_checks} />}

          <section className="bg-white rounded-2xl border border-gray-200 p-5">
            <div className="flex items-center justify-between mb-3">
              <div>
                <h2 className="font-semibold text-gray-900">Day by day</h2>
                <p className="text-xs text-gray-500">Parcels booked each day, and where they are now</p>
              </div>
              <button onClick={() => setShowTable((s) => !s)} className="text-sm text-blue-600 font-medium hover:underline">
                {showTable ? 'Show chart' : 'Show as table'}
              </button>
            </div>
            {showTable ? (
              <div className="overflow-x-auto max-h-80">
                <table className="w-full text-sm">
                  <thead className="bg-gray-50 sticky top-0">
                    <tr>{['Booked on', 'Booked', ...SPLIT.map((x) => x.label)].map((h) => <th key={h} className="text-left p-2 font-semibold text-gray-700">{h}</th>)}</tr>
                  </thead>
                  <tbody>
                    {[...data.trend].reverse().map((d) => (
                      <tr key={d.day} className="border-t border-gray-100 tabular-nums">
                        <td className="p-2">{shortDay(d.day)}</td><td className="p-2 font-semibold">{d.booked}</td>
                        {SPLIT.map((x) => <td key={x.key} className="p-2">{d[x.key] ?? 0}</td>)}
                      </tr>
                    ))}
                  </tbody>
                </table>
              </div>
            ) : (
              <OutcomeChart trend={data.trend} />
            )}
          </section>

          <div className="grid lg:grid-cols-2 gap-6">
            <section className="bg-white rounded-2xl border border-gray-200 p-5">
              <h2 className="font-semibold text-gray-900 mb-3">By city</h2>
              {data.cities.length === 0 ? <p className="text-sm text-gray-500">No parcels in this period.</p> : (
                <table className="w-full text-sm">
                  <thead>
                    <tr className="text-left text-gray-500 text-xs">
                      <th className="pb-2 font-medium">City</th><th className="pb-2 font-medium text-right">Booked</th>
                      <th className="pb-2 font-medium text-right">Delivered</th><th className="pb-2 font-medium text-right">Returned</th>
                      <th className="pb-2 font-medium text-right">Open</th><th className="pb-2 font-medium text-right">Success</th>
                    </tr>
                  </thead>
                  <tbody className="tabular-nums">
                    {data.cities.map((c) => (
                      <tr key={c.city} className="border-t border-gray-100">
                        <td className="py-2 font-medium text-gray-900">{c.city}</td>
                        <td className="py-2 text-right">{c.booked}</td><td className="py-2 text-right">{c.delivered}</td>
                        <td className="py-2 text-right">{c.returned}</td><td className="py-2 text-right">{c.open}</td>
                        <td className="py-2 text-right font-semibold"><Rate value={c.delivery_rate} /></td>
                      </tr>
                    ))}
                  </tbody>
                </table>
              )}
            </section>

            <section className="bg-white rounded-2xl border border-gray-200 p-5">
              <h2 className="font-semibold text-gray-900 mb-3">Why deliveries failed</h2>
              {data.attempt_reasons.length === 0 ? <p className="text-sm text-gray-500">No failed attempts in this period.</p> : (
                <ul className="space-y-3">
                  {data.attempt_reasons.map((r) => (
                    <li key={r.reason}>
                      <div className="flex justify-between text-sm mb-1">
                        <span className="text-gray-700">{r.reason}</span>
                        <span className="font-semibold text-gray-900 tabular-nums">{r.count}</span>
                      </div>
                      <div className="h-2 bg-gray-100 rounded-full">
                        <div className="h-2 rounded-full" style={{ width: `${(100 * r.count) / maxReason}%`, background: REASON_BAR }} />
                      </div>
                    </li>
                  ))}
                </ul>
              )}
            </section>
          </div>
        </>
      )}
    </div>
  );
}
