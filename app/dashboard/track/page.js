'use client';

// ============================================
// TRACK PARCEL PAGE
// ============================================
// Track parcels by tracking ID with timeline display
// ============================================

import { useEffect, useState } from 'react';
import Link from 'next/link';
import { useAuth } from '@/contexts/AuthContext';
import DeliveryProof from '@/components/DeliveryProof';

export default function TrackPage() {
  const { getToken } = useAuth();
  const [trackingId, setTrackingId] = useState('');
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState(null);
  const [trackingData, setTrackingData] = useState(null);
  const [trackedId, setTrackedId] = useState(null);

  // Handle tracking
  const handleTrack = async (e, idOverride) => {
    e?.preventDefault();
    const id = (idOverride ?? trackingId).trim();

    if (!id) {
      setError('Please enter a tracking number');
      return;
    }

    setLoading(true);
    setError(null);
    setTrackingData(null);

    try {
      const token = await getToken();
      const response = await fetch(`/api/track?id=${encodeURIComponent(id)}`, {
        headers: { 'Authorization': `Bearer ${token}` },
      });
      const data = await response.json();

      if (response.ok) {
        setTrackingData(data);
        setTrackedId(id);
      } else {
        setError(data.error || data.detail || 'Could not find tracking information');
      }
    } catch (err) {
      setError(err.message);
    }

    setLoading(false);
  };

  // Opened from the Orders list: /dashboard/track?id=ISB...
  useEffect(() => {
    const id = new URLSearchParams(window.location.search).get('id');
    if (id) {
      setTrackingId(id);
      handleTrack(null, id);
    }
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, []);

  // Format date
  const formatDate = (dateStr) => {
    if (!dateStr) return '';
    try {
      return new Date(dateStr).toLocaleString('en-PK', {
        day: 'numeric',
        month: 'short',
        year: 'numeric',
        hour: '2-digit',
        minute: '2-digit',
      });
    } catch {
      return dateStr;
    }
  };

  // Parse tracking history from various response formats
  const parseTrackingHistory = (data) => {
    if (Array.isArray(data)) return data;
    if (data.history) return data.history;
    if (data.data) return data.data;
    return [data];
  };

  // Get current status
  const getCurrentStatus = (data) => {
    if (Array.isArray(data) && data.length > 0) {
      return data[0].status || data[0].Status || 'Unknown';
    }
    return data.status || data.current_status || 'Unknown';
  };

  // Get status color class
  const getStatusClass = (status) => {
    const s = status?.toLowerCase() || '';
    if (s.includes('deliver')) return 'from-green-500 to-green-700';
    if (s.includes('cancel') || s.includes('return')) return 'from-red-500 to-red-700';
    return 'from-blue-500 to-blue-700';
  };

  return (
    <div>
      {/* Page Header */}
      <div className="mb-6">
        <h1 className="text-2xl font-bold text-gray-900">Track Parcel</h1>
        <p className="text-gray-500">Enter your tracking number to see shipment status</p>
      </div>

      {/* Search Card */}
      <div className="bg-white rounded-2xl border border-gray-200 p-6">
        {/* Search Form */}
        <form onSubmit={handleTrack} className="flex gap-3 mb-6">
          <input
            type="text"
            value={trackingId}
            onChange={(e) => setTrackingId(e.target.value)}
            placeholder="Enter tracking number (e.g., RWP26010000765)"
            className="flex-1 px-4 py-3 bg-gray-50 border border-gray-200 rounded-xl font-mono text-sm
                       focus:outline-none focus:border-blue-500 focus:ring-2 focus:ring-blue-500/20"
          />
          <button
            type="submit"
            disabled={loading}
            className="px-6 py-3 bg-blue-500 text-white font-semibold rounded-xl
                       hover:bg-blue-600 transition-all disabled:bg-gray-400
                       flex items-center gap-2"
          >
            {loading ? (
              <div className="w-5 h-5 border-2 border-white/30 border-t-white rounded-full animate-spin"></div>
            ) : (
              <svg className="w-5 h-5" fill="none" viewBox="0 0 24 24" stroke="currentColor" strokeWidth={2}>
                <path strokeLinecap="round" strokeLinejoin="round" d="M21 21l-6-6m2-5a7 7 0 11-14 0 7 7 0 0114 0z" />
              </svg>
            )}
            Track
          </button>
        </form>

        {/* Error Message */}
        {error && (
          <div className="bg-red-50 text-red-700 px-4 py-3 rounded-xl mb-6">
            {error}
          </div>
        )}

        {/* Tracking Results */}
        {trackingData && (
          <div>
            {/* Status Banner */}
            <div className={`bg-gradient-to-r ${getStatusClass(getCurrentStatus(trackingData))} text-white p-6 rounded-2xl mb-6 flex items-center gap-4`}>
              <div className="w-14 h-14 bg-white/20 rounded-xl flex items-center justify-center">
                <svg className="w-8 h-8" fill="none" viewBox="0 0 24 24" stroke="currentColor" strokeWidth={2}>
                  <path strokeLinecap="round" strokeLinejoin="round" d="M20 7l-8-4-8 4m16 0l-8 4m8-4v10l-8 4m0-10L4 7m8 4v10M4 7v10l8 4" />
                </svg>
              </div>
              <div>
                <h3 className="text-2xl font-bold">{getCurrentStatus(trackingData)}</h3>
                <p className="text-white/80">Tracking: {trackingId}</p>
                {trackedId && (
                  <Link href={`/dashboard/parcels/${encodeURIComponent(trackedId)}`} className="text-sm font-semibold underline text-white">
                    Open full parcel page
                  </Link>
                )}
              </div>
            </div>

            {/* Timeline */}
            <h3 className="text-sm font-medium text-gray-500 mb-4">Shipment History</h3>
            <div className="relative pl-8 border-l-2 border-gray-200 space-y-6">
              {parseTrackingHistory(trackingData).length === 0 ? (
                <p className="text-gray-500">No tracking history available</p>
              ) : (
                parseTrackingHistory(trackingData).map((item, index) => {
                  const isFirst = index === 0;
                  const status = item.status || item.Status || item.event || 'Update';
                  const description = item.description || item.Description || item.remarks || item.Remarks || item.location || '';
                  const date = item.date || item.Date || item.created_at || item.timestamp || item.DateTime || '';

                  return (
                    <div key={index} className="relative">
                      {/* Dot */}
                      <div className={`absolute -left-[25px] w-4 h-4 rounded-full border-2 border-white ${
                        isFirst ? 'bg-blue-500 ring-4 ring-blue-100' : 'bg-green-500'
                      }`}></div>
                      
                      {/* Content */}
                      <div>
                        <h4 className={`font-semibold ${isFirst ? 'text-blue-600' : 'text-gray-900'}`}>
                          {status}
                        </h4>
                        {description && (
                          <p className="text-gray-500 text-sm mt-0.5">{description}</p>
                        )}
                        {date && (
                          <p className="text-gray-400 text-xs font-mono mt-1">{formatDate(date)}</p>
                        )}
                      </div>
                    </div>
                  );
                })
              )}
            </div>

            {trackedId && (
              <div className="mt-8 pt-6 border-t border-gray-200">
                <DeliveryProof trackingId={trackedId} getToken={getToken} />
              </div>
            )}
          </div>
        )}

        {/* Empty State */}
        {!trackingData && !loading && !error && (
          <div className="text-center py-12 text-gray-400">
            <svg className="w-16 h-16 mx-auto mb-4 text-gray-300" fill="none" viewBox="0 0 24 24" stroke="currentColor" strokeWidth={1}>
              <path strokeLinecap="round" strokeLinejoin="round" d="M21 21l-6-6m2-5a7 7 0 11-14 0 7 7 0 0114 0z" />
            </svg>
            <p>Enter a tracking number above to see shipment details</p>
          </div>
        )}
      </div>
    </div>
  );
}
