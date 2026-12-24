'use client';

import Link from 'next/link';

// ============================================
// ORDERS PAGE
// ============================================
// Displays list of all orders with pagination
// ============================================

import { useState, useEffect } from 'react';
import { useAuth } from '@/contexts/AuthContext';
import TrustBadge, { useTrustScores } from '@/components/TrustBadge';

export default function OrdersPage() {
  const { getToken } = useAuth();
  const [orders, setOrders] = useState([]);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState(null);
  
  // Pagination state
  const [page, setPage] = useState(1);
  const [totalPages, setTotalPages] = useState(1);
  const [total, setTotal] = useState(0);

  // Fetch orders
  const fetchOrders = async (pageNum = 1) => {
    setLoading(true);
    setError(null);

    try {
      const token = await getToken();
      const response = await fetch(`/api/orders?page=${pageNum}&page_size=20`, {
        headers: { 'Authorization': `Bearer ${token}` },
      });
      const data = await response.json();

      if (response.ok) {
        setOrders(data.data || []);
        setPage(data.page);
        setTotalPages(data.total_pages);
        setTotal(data.total);
      } else {
        setError(data.error || 'Failed to fetch orders');
      }
    } catch (err) {
      setError(err.message);
    }

    setLoading(false);
  };

  const trust = useTrustScores(getToken, orders.map((o) => o.customer_phone));

  // Fetch on mount
  useEffect(() => {
    fetchOrders(1);
  }, []);

  // Format date
  const formatDate = (dateStr) => {
    if (!dateStr) return '-';
    return new Date(dateStr).toLocaleDateString('en-PK', {
      day: 'numeric',
      month: 'short',
      year: 'numeric',
    });
  };

  // Get status badge class
  const getStatusClass = (status) => {
    const s = status?.toLowerCase() || '';
    if (s.includes('deliver')) return 'bg-green-100 text-green-800';
    if (s.includes('transit') || s.includes('booked')) return 'bg-blue-100 text-blue-800';
    if (s.includes('cancel') || s.includes('return')) return 'bg-red-100 text-red-800';
    if (s.includes('pending')) return 'bg-yellow-100 text-yellow-800';
    return 'bg-gray-100 text-gray-800';
  };

  return (
    <div>
      {/* Page Header */}
      <div className="mb-6">
        <h1 className="text-2xl font-bold text-gray-900">My Orders</h1>
        <p className="text-gray-500">View all your booked parcels and their status</p>
      </div>

      {/* Orders Card */}
      <div className="bg-white rounded-2xl border border-gray-200 p-6">
        {/* Stats & Refresh */}
        <div className="flex justify-between items-center mb-6 flex-wrap gap-4">
          <div className="flex gap-8">
            <div className="text-center">
              <div className="text-2xl font-bold text-blue-500">{total.toLocaleString()}</div>
              <div className="text-xs text-gray-500 uppercase tracking-wide">Total Orders</div>
            </div>
            <div className="text-center">
              <div className="text-2xl font-bold text-blue-500">{page}/{totalPages}</div>
              <div className="text-xs text-gray-500 uppercase tracking-wide">Page</div>
            </div>
          </div>
          <button
            onClick={() => fetchOrders(page)}
            className="px-4 py-2 bg-blue-500 text-white font-medium rounded-xl hover:bg-blue-600 transition-all flex items-center gap-2"
          >
            <svg className="w-4 h-4" fill="none" viewBox="0 0 24 24" stroke="currentColor" strokeWidth={2}>
              <path strokeLinecap="round" strokeLinejoin="round" d="M4 4v5h.582m15.356 2A8.001 8.001 0 004.582 9m0 0H9m11 11v-5h-.581m0 0a8.003 8.003 0 01-15.357-2m15.357 2H15" />
            </svg>
            Refresh
          </button>
        </div>

        {/* Error Message */}
        {error && (
          <div className="bg-red-50 text-red-700 px-4 py-3 rounded-xl mb-4">
            {error}
          </div>
        )}

        {/* Table */}
        <div className="overflow-x-auto">
          <table className="w-full text-sm">
            <thead>
              <tr className="bg-gray-50">
                <th className="text-left p-3 font-semibold text-gray-700">Tracking ID</th>
                <th className="text-left p-3 font-semibold text-gray-700">Customer</th>
                <th className="text-left p-3 font-semibold text-gray-700">City</th>
                <th className="text-left p-3 font-semibold text-gray-700">Amount</th>
                <th className="text-left p-3 font-semibold text-gray-700">Status</th>
                <th className="text-left p-3 font-semibold text-gray-700">Date</th>
                <th className="text-left p-3 font-semibold text-gray-700">Airway Bill</th>
              </tr>
            </thead>
            <tbody>
              {loading ? (
                // Loading skeleton
                [...Array(5)].map((_, i) => (
                  <tr key={i} className="border-t border-gray-100">
                    <td className="p-3"><div className="h-4 bg-gray-200 rounded animate-pulse w-24"></div></td>
                    <td className="p-3"><div className="h-4 bg-gray-200 rounded animate-pulse w-28"></div></td>
                    <td className="p-3"><div className="h-4 bg-gray-200 rounded animate-pulse w-20"></div></td>
                    <td className="p-3"><div className="h-4 bg-gray-200 rounded animate-pulse w-16"></div></td>
                    <td className="p-3"><div className="h-4 bg-gray-200 rounded animate-pulse w-20"></div></td>
                    <td className="p-3"><div className="h-4 bg-gray-200 rounded animate-pulse w-24"></div></td>
                    <td className="p-3"><div className="h-4 bg-gray-200 rounded animate-pulse w-12"></div></td>
                  </tr>
                ))
              ) : orders.length === 0 ? (
                <tr>
                  <td colSpan={7} className="p-8 text-center text-gray-500">
                    No orders found
                  </td>
                </tr>
              ) : (
                orders.map((order) => (
                  <tr key={order.id} className="border-t border-gray-100 hover:bg-gray-50">
                    <td className="p-3">
                      <Link
                        href={`/dashboard/parcels/${encodeURIComponent(order.tracking_id)}`}
                        className="font-mono text-blue-500 text-xs hover:underline"
                        title="Full parcel details and delivery proof"
                      >
                        {order.tracking_id}
                      </Link>
                    </td>
                    <td className="p-3 text-gray-700">
                      <div>{order.customer_name || '-'}</div>
                      <TrustBadge trust={trust[order.customer_phone]} />
                    </td>
                    <td className="p-3 text-gray-700">{order.customer_city || '-'}</td>
                    <td className="p-3 font-semibold text-gray-900">
                      Rs {order.total_collection_amount?.toLocaleString() || '0'}
                    </td>
                    <td className="p-3">
                      <span className={`px-3 py-1 rounded-full text-xs font-semibold ${getStatusClass(order.status)}`}>
                        {order.status}
                      </span>
                    </td>
                    <td className="p-3 text-gray-500 text-xs">{formatDate(order.created_at)}</td>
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
                ))
              )}
            </tbody>
          </table>
        </div>

        {/* Pagination */}
        <div className="flex justify-between items-center mt-6 pt-4 border-t border-gray-100 flex-wrap gap-4">
          <span className="text-gray-500 text-sm">
            Showing {orders.length > 0 ? ((page - 1) * 20) + 1 : 0}-{Math.min(page * 20, total)} of {total.toLocaleString()} orders
          </span>
          <div className="flex gap-1">
            <button
              onClick={() => fetchOrders(page - 1)}
              disabled={page <= 1 || loading}
              className="px-3 py-1 border border-gray-200 rounded text-sm hover:border-blue-500 hover:text-blue-500 disabled:opacity-50 disabled:cursor-not-allowed"
            >
              ← Prev
            </button>
            
            {/* Page numbers */}
            {[...Array(Math.min(5, totalPages))].map((_, i) => {
              let pageNum;
              if (totalPages <= 5) {
                pageNum = i + 1;
              } else if (page <= 3) {
                pageNum = i + 1;
              } else if (page >= totalPages - 2) {
                pageNum = totalPages - 4 + i;
              } else {
                pageNum = page - 2 + i;
              }

              if (pageNum < 1 || pageNum > totalPages) return null;

              return (
                <button
                  key={pageNum}
                  onClick={() => fetchOrders(pageNum)}
                  disabled={loading}
                  className={`px-3 py-1 rounded text-sm ${
                    page === pageNum
                      ? 'bg-blue-500 text-white'
                      : 'border border-gray-200 hover:border-blue-500 hover:text-blue-500'
                  }`}
                >
                  {pageNum}
                </button>
              );
            })}

            {totalPages > 5 && page < totalPages - 2 && (
              <>
                <span className="px-2 text-gray-400">...</span>
                <button
                  onClick={() => fetchOrders(totalPages)}
                  disabled={loading}
                  className="px-3 py-1 border border-gray-200 rounded text-sm hover:border-blue-500 hover:text-blue-500"
                >
                  {totalPages}
                </button>
              </>
            )}

            <button
              onClick={() => fetchOrders(page + 1)}
              disabled={page >= totalPages || loading}
              className="px-3 py-1 border border-gray-200 rounded text-sm hover:border-blue-500 hover:text-blue-500 disabled:opacity-50 disabled:cursor-not-allowed"
            >
              Next →
            </button>
          </div>
        </div>
      </div>
    </div>
  );
}
