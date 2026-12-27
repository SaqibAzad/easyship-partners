'use client';

// ============================================
// ORDERS PAGE
// ============================================
// Every parcel the partner booked. Search any detail, filter by the actual
// status, the latest attempt's reason, the customer check, or parcels that
// have delivery proof (rider location, calls, recordings), which opens
// inline. Sort by date or by customer, and download what matches as a CSV.
// ============================================

import { Fragment, useCallback, useEffect, useState } from 'react';
import Link from 'next/link';
import { useAuth } from '@/contexts/AuthContext';
import TrustBadge, { useTrustScores, CHECK_LEVELS, levelName, shortLabel } from '@/components/TrustBadge';
import DeliveryProof from '@/components/DeliveryProof';
import { clientApi, rupees, formatWhen } from '@/lib/clientApi';
import { downloadCsv, todayStamp, csvDate } from '@/lib/csv';

const PAGE_SIZE = 20;
const EXPORT_MAX = 20000;

const SORTS = [
  ['newest', 'Newest first'],
  ['oldest', 'Oldest first'],
  ['best', 'Best customers first'],
  ['risky', 'Riskiest customers first'],
];

const formatDate = (dateStr) =>
  dateStr ? new Date(dateStr).toLocaleDateString('en-PK', { day: 'numeric', month: 'short', year: 'numeric' }) : '-';

// Badge colour by what the status means (same groups as the Overview).
function statusClass(status) {
  const s = (status || '').trim().toLowerCase();
  if (['delivered', 'settled', 'confirming delivery'].includes(s)) return 'bg-green-100 text-green-800';
  if (['returned', 'returned to supplier', 'out for return', 'cancelled', 'canceled'].includes(s)) return 'bg-red-100 text-red-800';
  if (s === 'attempted') return 'bg-amber-100 text-amber-800';
  if (s === 'out for delivery') return 'bg-blue-100 text-blue-800';
  return 'bg-slate-100 text-slate-700';
}

const icon = {
  pin: 'M12 21s-7-6.2-7-11a7 7 0 1114 0c0 4.8-7 11-7 11zm0-8.5a2.5 2.5 0 100-5 2.5 2.5 0 000 5z',
  phone: 'M3 5a2 2 0 012-2h2.3a1 1 0 01.95.68l1.1 3.3a1 1 0 01-.5 1.2l-1.6.8a11 11 0 005.3 5.3l.8-1.6a1 1 0 011.2-.5l3.3 1.1a1 1 0 01.68.95V19a2 2 0 01-2 2h-1C9.7 21 3 14.3 3 6V5z',
  mic: 'M12 15a3 3 0 003-3V6a3 3 0 10-6 0v6a3 3 0 003 3zm6-3a6 6 0 01-12 0m6 6v3',
};

function Icon({ d, className = 'w-3.5 h-3.5' }) {
  return (
    <svg className={className} fill="none" viewBox="0 0 24 24" stroke="currentColor" strokeWidth={2} aria-hidden="true">
      <path strokeLinecap="round" strokeLinejoin="round" d={d} />
    </svg>
  );
}

// What proof a parcel has, as small labelled chips.
function ProofChips({ proof }) {
  const chips = [];
  if (proof.located) chips.push(['pin', `Location ×${proof.located}`, 'bg-emerald-50 text-emerald-700']);
  if (proof.calls) chips.push(['phone', `${proof.calls} call${proof.calls > 1 ? 's' : ''}${proof.answered ? ` · ${proof.answered} answered` : ''}`, 'bg-sky-50 text-sky-700']);
  if (proof.recordings) chips.push(['mic', `${proof.recordings} recording${proof.recordings > 1 ? 's' : ''}`, 'bg-violet-50 text-violet-700']);
  return (
    <div className="flex flex-wrap gap-1">
      {chips.map(([k, label, tone]) => (
        <span key={k} className={`inline-flex items-center gap-1 px-1.5 py-0.5 rounded-md text-[11px] font-medium ${tone}`}>
          <Icon d={icon[k]} className="w-3 h-3" />{label}
        </span>
      ))}
    </div>
  );
}

export default function OrdersPage() {
  const { getToken } = useAuth();
  const [orders, setOrders] = useState([]);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState(null);
  const [page, setPage] = useState(1);
  const [totalPages, setTotalPages] = useState(1);
  const [total, setTotal] = useState(0);

  const [query, setQuery] = useState('');
  const [search, setSearch] = useState(''); // query, after the user pauses typing
  const [status, setStatus] = useState('');
  const [reason, setReason] = useState('');
  const [proofOnly, setProofOnly] = useState(false);
  const [flag, setFlag] = useState('');
  const [sort, setSort] = useState('newest');
  const [ready, setReady] = useState(false);
  const [filters, setFilters] = useState({ statuses: [], reasons: [], flags: [] });
  const [open, setOpen] = useState(null);
  const [exporting, setExporting] = useState(false);
  const [exportNote, setExportNote] = useState('');

  const filtered = Boolean(search || status || reason || proofOnly || flag);

  // Links from the Overview open this page already filtered, e.g. ?flag=red.
  useEffect(() => {
    const qs = new URLSearchParams(window.location.search);
    const f = qs.get('flag');
    if (f && CHECK_LEVELS.some((l) => l.key === f)) setFlag(f);
    const so = qs.get('sort');
    if (so && SORTS.some(([k]) => k === so)) setSort(so);
    const st = qs.get('status');
    if (st) setStatus(st);
    setReady(true);
  }, []);

  useEffect(() => {
    const t = setTimeout(() => setSearch(query.trim()), 350);
    return () => clearTimeout(t);
  }, [query]);

  useEffect(() => {
    clientApi(getToken, 'orders/filters').then(setFilters).catch(() => {});
  }, [getToken]);

  const filterQuery = useCallback(() => {
    const qs = new URLSearchParams();
    if (search) qs.set('q', search);
    if (status) qs.set('status', status);
    if (reason) qs.set('reason', reason);
    if (proofOnly) qs.set('proof', 'true');
    if (flag) qs.set('flag', flag);
    if (sort !== 'newest') qs.set('sort', sort);
    return qs;
  }, [search, status, reason, proofOnly, flag, sort]);

  const fetchOrders = useCallback(async (pageNum = 1) => {
    setLoading(true);
    setError(null);
    const qs = filterQuery();
    qs.set('page', String(pageNum));
    qs.set('page_size', String(PAGE_SIZE));
    try {
      const data = await clientApi(getToken, `orders?${qs}`);
      setOrders(data.data || []);
      setPage(data.page);
      setTotalPages(data.total_pages);
      setTotal(data.total);
      setOpen(null);
    } catch (err) {
      setError(err.message);
    }
    setLoading(false);
  }, [getToken, filterQuery]);

  useEffect(() => {
    if (ready) fetchOrders(1);
  }, [fetchOrders, ready]);

  // Orders checked when booked carry their label; the rest are looked up live.
  const trust = useTrustScores(getToken, orders.filter((o) => !o.check).map((o) => o.customer_phone));
  const checkOf = (o) => o.check || trust[o.customer_phone];

  const clear = () => {
    setQuery('');
    setSearch('');
    setStatus('');
    setReason('');
    setProofOnly(false);
    setFlag('');
  };

  const flagCount = (key) => filters.flags?.find((f) => f.level === key)?.count;

  const exportCsv = async () => {
    setExporting(true);
    setExportNote('');
    try {
      // The API sends up to 3,000 rows a call; fetch pages until done (max 20,000).
      const got = [];
      let total = 0;
      for (let offset = 0; offset < EXPORT_MAX; offset += 3000) {
        const qs = filterQuery();
        qs.set('offset', String(offset));
        const part = await clientApi(getToken, `orders/export?${qs}`);
        total = part.total;
        got.push(...part.rows);
        setExportNote(total > 3000 ? `Preparing ${Math.min(got.length, total).toLocaleString()} of ${Math.min(total, EXPORT_MAX).toLocaleString()} orders…` : '');
        if (!part.more) break;
      }
      const data = { rows: got.slice(0, EXPORT_MAX), total };
      const rows = [[
        'Tracking ID', 'Order #', 'Booked', 'Customer', 'Phone', 'City', 'Area', 'Address', 'Product', 'Quantity',
        'COD (Rs)', 'Prepaid', 'Status', 'Last attempt reason', 'Last attempt at', 'Customer group', 'Customer check', 'Why',
      ]];
      for (const r of data.rows) {
        const c = r.customer_check;
        rows.push([
          r.tracking_id, r.order_ref || '', csvDate(r.booked_at), r.customer_name || '', r.customer_phone || '',
          r.city || '', r.area || '', r.address || '', r.product || '', r.quantity ?? '',
          r.cod, r.prepaid ? 'Yes' : 'No', r.status || '', r.last_attempt_reason || '', csvDate(r.last_attempt_at),
          c ? levelName(c.level) : '', c ? shortLabel(c) : '', c ? c.reasons.join('; ') : '',
        ]);
      }
      const tag = flag ? `-${flag}` : '';
      downloadCsv(rows, `easyship-orders${tag}-${todayStamp()}.csv`);
      setExportNote('');
      if (data.total > data.rows.length) {
        setExportNote(`Downloaded the first ${data.rows.length.toLocaleString()} of ${data.total.toLocaleString()} orders. Narrow the filters to get the rest.`);
      }
    } catch (err) {
      setExportNote(`Could not download: ${err.message}`);
    }
    setExporting(false);
  };

  const select = 'px-3 py-2.5 bg-white border border-gray-200 rounded-xl text-sm focus:outline-none focus:border-blue-500 max-w-[16rem]';

  return (
    <div>
      <div className="mb-6">
        <h1 className="text-2xl font-bold text-gray-900">My Orders</h1>
        <p className="text-gray-500">View all your booked parcels and their status</p>
      </div>

      <div className="bg-white rounded-2xl border border-gray-200 p-6">
        <div className="flex justify-between items-center mb-5 flex-wrap gap-4">
          <div className="flex gap-8">
            <div className="text-center">
              <div className="text-2xl font-bold text-blue-500 tabular-nums">{total.toLocaleString()}</div>
              <div className="text-xs text-gray-500 uppercase tracking-wide">{filtered ? 'Matching orders' : 'Total orders'}</div>
            </div>
            <div className="text-center">
              <div className="text-2xl font-bold text-blue-500 tabular-nums">{page}/{totalPages}</div>
              <div className="text-xs text-gray-500 uppercase tracking-wide">Page</div>
            </div>
          </div>
          <div className="flex gap-2">
          <button
            onClick={exportCsv}
            disabled={exporting || total === 0}
            className="px-4 py-2 bg-white border border-gray-200 text-gray-800 font-medium rounded-xl hover:bg-gray-50 transition-all flex items-center gap-2 disabled:opacity-50 disabled:cursor-not-allowed"
            title="Download every order that matches the filters"
          >
            <svg className="w-4 h-4" fill="none" viewBox="0 0 24 24" stroke="currentColor" strokeWidth={2} aria-hidden="true">
              <path strokeLinecap="round" strokeLinejoin="round" d="M4 16v1a3 3 0 003 3h10a3 3 0 003-3v-1m-4-4l-4 4m0 0l-4-4m4 4V4" />
            </svg>
            {exporting ? 'Preparing…' : 'Download CSV'}
          </button>
          <button
            onClick={() => fetchOrders(page)}
            className="px-4 py-2 bg-blue-500 text-white font-medium rounded-xl hover:bg-blue-600 transition-all flex items-center gap-2"
          >
            <svg className="w-4 h-4" fill="none" viewBox="0 0 24 24" stroke="currentColor" strokeWidth={2} aria-hidden="true">
              <path strokeLinecap="round" strokeLinejoin="round" d="M4 4v5h.582m15.356 2A8.001 8.001 0 004.582 9m0 0H9m11 11v-5h-.581m0 0a8.003 8.003 0 01-15.357-2m15.357 2H15" />
            </svg>
            Refresh
          </button>
          </div>
        </div>
        {exportNote && <p className="text-sm text-gray-600 -mt-2 mb-4" role="status">{exportNote}</p>}

        {/* Customer check: one tap filters by the customer's delivery history */}
        <div className="flex flex-wrap items-center gap-2 mb-4" role="group" aria-label="Customer">
          <span className="text-xs font-semibold text-gray-500 uppercase tracking-wide mr-1">Customer</span>
          {[{ key: '', label: 'All customers' }, ...CHECK_LEVELS].map((l) => {
            const n = l.key ? flagCount(l.key) : null;
            const on = flag === l.key;
            return (
              <button key={l.key || 'all'} onClick={() => setFlag(l.key)} aria-pressed={on} title={l.hint || ''}
                className={`inline-flex items-center gap-1.5 px-3 py-1.5 text-sm rounded-full border transition-colors ${on
                  ? 'bg-slate-900 border-slate-900 text-white' : 'bg-white border-gray-200 text-gray-700 hover:border-gray-400'}`}>
                {l.dot && <span className={`w-2 h-2 rounded-full ${l.dot}`} aria-hidden="true" />}
                {l.label}
                {n != null && <span className={`tabular-nums ${on ? 'text-white/70' : 'text-gray-400'}`}>{n.toLocaleString()}</span>}
              </button>
            );
          })}
        </div>

        {/* Search and filters */}
        <div className="flex flex-wrap items-center gap-3 mb-5">
          <label className="relative flex-1 min-w-[260px]">
            <span className="sr-only">Search orders</span>
            <svg className="w-4 h-4 text-gray-400 absolute left-3 top-1/2 -translate-y-1/2" fill="none" viewBox="0 0 24 24" stroke="currentColor" strokeWidth={2} aria-hidden="true">
              <path strokeLinecap="round" strokeLinejoin="round" d="M21 21l-6-6m2-5a7 7 0 11-14 0 7 7 0 0114 0z" />
            </svg>
            <input type="search" value={query} onChange={(e) => setQuery(e.target.value)}
              placeholder="Search tracking ID, order #, name, phone, city, address, product"
              className="w-full pl-9 pr-3 py-2.5 bg-white border border-gray-200 rounded-xl text-sm focus:outline-none focus:border-blue-500 focus:ring-2 focus:ring-blue-500/20" />
          </label>
          <label className="sr-only" htmlFor="f-status">Status</label>
          <select id="f-status" value={status} onChange={(e) => setStatus(e.target.value)} className={select}>
            <option value="">All statuses</option>
            {filters.statuses.map((s) => (
              <option key={s.key} value={s.key}>{s.label} ({s.count.toLocaleString()})</option>
            ))}
          </select>
          <label className="sr-only" htmlFor="f-reason">Why it is attempted now</label>
          <select id="f-reason" value={reason} onChange={(e) => setReason(e.target.value)} className={select}>
            <option value="">Attempted now: any reason</option>
            {filters.reasons.map((r) => (
              <option key={r.reason} value={r.reason}>{r.reason} ({r.count.toLocaleString()})</option>
            ))}
          </select>
          <label className="sr-only" htmlFor="f-sort">Sort</label>
          <select id="f-sort" value={sort} onChange={(e) => setSort(e.target.value)} className={select}>
            {SORTS.map(([k, label]) => <option key={k} value={k}>{label}</option>)}
          </select>
          <label className="inline-flex items-center gap-2 text-sm text-gray-700 cursor-pointer select-none px-1">
            <input type="checkbox" checked={proofOnly} onChange={(e) => setProofOnly(e.target.checked)}
              className="w-4 h-4 rounded border-gray-300 text-blue-600 focus:ring-blue-500" />
            Has delivery proof
          </label>
          {filtered && (
            <button onClick={clear} className="text-sm text-blue-600 font-medium hover:underline">Clear</button>
          )}
        </div>

        {error && <div className="bg-red-50 text-red-700 px-4 py-3 rounded-xl mb-4">{error}</div>}

        <div className="overflow-x-auto">
          <table className="w-full text-sm">
            <thead>
              <tr className="bg-gray-50">
                {['Tracking ID', 'Customer', 'City', 'Amount', 'Status', 'Booked', 'Delivery proof', 'Airway Bill'].map((h) => (
                  <th key={h} className="text-left p-3 font-semibold text-gray-700 whitespace-nowrap">{h}</th>
                ))}
              </tr>
            </thead>
            <tbody>
              {loading ? (
                [...Array(5)].map((_, i) => (
                  <tr key={i} className="border-t border-gray-100">
                    {['w-24', 'w-28', 'w-20', 'w-16', 'w-20', 'w-20', 'w-24', 'w-12'].map((w, j) => (
                      <td key={j} className="p-3"><div className={`h-4 bg-gray-200 rounded animate-pulse ${w}`}></div></td>
                    ))}
                  </tr>
                ))
              ) : orders.length === 0 ? (
                <tr>
                  <td colSpan={8} className="p-8 text-center text-gray-500">
                    {filtered ? (
                      <>No orders match. <button onClick={clear} className="text-blue-600 hover:underline">Clear filters</button></>
                    ) : 'No orders found'}
                  </td>
                </tr>
              ) : (
                orders.map((order) => (
                  <Fragment key={order.tracking_id}>
                    <tr className={`border-t border-gray-100 hover:bg-gray-50 align-top ${open === order.tracking_id ? 'bg-blue-50/40' : ''}`}>
                      <td className="p-3">
                        <Link
                          href={`/dashboard/parcels/${encodeURIComponent(order.tracking_id)}`}
                          className="font-mono text-blue-500 text-xs hover:underline"
                          title="Full parcel details and delivery proof"
                        >
                          {order.tracking_id}
                        </Link>
                        {order.order_ref_number && <div className="text-[11px] text-gray-400">#{order.order_ref_number}</div>}
                      </td>
                      <td className="p-3 text-gray-700">
                        <div>{order.customer_name || '-'}</div>
                        <TrustBadge trust={checkOf(order)} />
                      </td>
                      <td className="p-3 text-gray-700">{order.customer_city || '-'}</td>
                      <td className="p-3 font-semibold text-gray-900 tabular-nums whitespace-nowrap">
                        {order.prepaid ? <span className="text-gray-500 font-medium">Prepaid</span> : rupees(order.total_collection_amount)}
                      </td>
                      <td className="p-3">
                        <span className={`px-3 py-1 rounded-full text-xs font-semibold whitespace-nowrap ${statusClass(order.status)}`}>
                          {order.status}
                        </span>
                        {order.last_reason && (
                          <div className="text-[11px] text-gray-500 mt-1 max-w-[12rem]" title={`Last attempt ${formatWhen(order.last_attempt_at)}`}>
                            {(order.status || '').trim().toLowerCase() === 'attempted'
                              ? (order.proof.attempts > 1 ? `${order.proof.attempts} attempts · ` : '')
                              : 'Earlier attempt: '}
                            {order.last_reason}
                          </div>
                        )}
                      </td>
                      <td className="p-3 text-gray-500 text-xs whitespace-nowrap">{formatDate(order.created_at)}</td>
                      <td className="p-3">
                        {order.proof.has_proof ? (
                          <div className="space-y-1">
                            <ProofChips proof={order.proof} />
                            <button
                              onClick={() => setOpen(open === order.tracking_id ? null : order.tracking_id)}
                              aria-expanded={open === order.tracking_id}
                              className="text-xs text-blue-600 font-medium hover:underline"
                            >
                              {open === order.tracking_id ? 'Hide proof' : 'View proof'}
                            </button>
                          </div>
                        ) : (
                          <span className="text-gray-400">-</span>
                        )}
                      </td>
                      <td className="p-3">
                        {order.airway_bill_url ? (
                          <a
                            href={order.airway_bill_url}
                            target="_blank"
                            rel="noopener noreferrer"
                            className="px-3 py-1 bg-slate-900 text-white text-xs font-medium rounded hover:bg-slate-700 transition-all inline-flex items-center gap-1"
                          >
                            📄 PDF
                          </a>
                        ) : (
                          <span className="text-gray-400">-</span>
                        )}
                      </td>
                    </tr>
                    {open === order.tracking_id && (
                      <tr className="bg-gray-50/60">
                        <td colSpan={8} className="p-4">
                          <DeliveryProof trackingId={order.tracking_id} getToken={getToken} />
                        </td>
                      </tr>
                    )}
                  </Fragment>
                ))
              )}
            </tbody>
          </table>
        </div>

        {/* Pagination */}
        <div className="flex justify-between items-center mt-6 flex-wrap gap-4">
          <div className="text-sm text-gray-500">
            Showing {orders.length > 0 ? ((page - 1) * PAGE_SIZE) + 1 : 0}-{Math.min(page * PAGE_SIZE, total)} of {total.toLocaleString()} orders
          </div>
          <div className="flex gap-2">
            <button
              onClick={() => fetchOrders(page - 1)}
              disabled={page <= 1 || loading}
              className="px-3 py-2 border border-gray-200 rounded-lg text-sm hover:bg-gray-50 disabled:opacity-50 disabled:cursor-not-allowed"
            >
              ← Prev
            </button>
            {[...Array(Math.min(5, totalPages))].map((_, i) => {
              let pageNum;
              if (totalPages <= 5) pageNum = i + 1;
              else if (page <= 3) pageNum = i + 1;
              else if (page >= totalPages - 2) pageNum = totalPages - 4 + i;
              else pageNum = page - 2 + i;
              return (
                <button
                  key={pageNum}
                  onClick={() => fetchOrders(pageNum)}
                  className={`px-3 py-2 rounded-lg text-sm ${page === pageNum ? 'bg-blue-500 text-white' : 'border border-gray-200 hover:bg-gray-50'}`}
                >
                  {pageNum}
                </button>
              );
            })}
            {totalPages > 5 && page < totalPages - 2 && (
              <>
                <span className="px-2 py-2 text-gray-400">…</span>
                <button
                  onClick={() => fetchOrders(totalPages)}
                  className="px-3 py-2 border border-gray-200 rounded-lg text-sm hover:bg-gray-50"
                >
                  {totalPages}
                </button>
              </>
            )}
            <button
              onClick={() => fetchOrders(page + 1)}
              disabled={page >= totalPages || loading}
              className="px-3 py-2 border border-gray-200 rounded-lg text-sm hover:bg-gray-50 disabled:opacity-50 disabled:cursor-not-allowed"
            >
              Next →
            </button>
          </div>
        </div>
      </div>
    </div>
  );
}
