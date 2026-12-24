'use client';

// A customer's delivery history across EasyShip, as a label only: never counts
// or percentages.

import { useEffect, useState } from 'react';
import { clientApi } from '@/lib/clientApi';

const TONES = {
  good: { cls: 'bg-emerald-50 text-emerald-800 border-emerald-200', icon: 'M5 13l4 4L19 7' },
  warn: { cls: 'bg-amber-50 text-amber-800 border-amber-200', icon: 'M12 9v2m0 4h.01M10.3 3.9L1.8 18a2 2 0 001.7 3h17a2 2 0 001.7-3L13.7 3.9a2 2 0 00-3.4 0z' },
  bad: { cls: 'bg-red-50 text-red-800 border-red-200', icon: 'M12 9v2m0 4h.01M10.3 3.9L1.8 18a2 2 0 001.7 3h17a2 2 0 001.7-3L13.7 3.9a2 2 0 00-3.4 0z' },
  neutral: { cls: 'bg-gray-50 text-gray-600 border-gray-200', icon: 'M13 16h-1v-4h-1m1-4h.01M21 12a9 9 0 11-18 0 9 9 0 0118 0z' },
};

const SHORT = {
  trusted: 'Trusted', good: 'Good history', caution: 'Refused before', risky: 'Often refuses',
  new: 'New customer', unknown: 'Check number',
};

export default function TrustBadge({ trust, full = false }) {
  if (!trust) return null;
  const tone = TONES[trust.tone] || TONES.neutral;
  return (
    <span
      title={trust.message}
      className={`inline-flex items-center gap-1 border rounded-lg font-medium ${tone.cls} ${full ? 'px-3 py-2 text-sm' : 'px-2 py-0.5 text-xs whitespace-nowrap'}`}
    >
      <svg className={full ? 'w-4 h-4 shrink-0' : 'w-3.5 h-3.5 shrink-0'} fill="none" viewBox="0 0 24 24" stroke="currentColor" strokeWidth={2} aria-hidden="true">
        <path strokeLinecap="round" strokeLinejoin="round" d={tone.icon} />
      </svg>
      {full ? trust.message : SHORT[trust.label] || trust.label}
    </span>
  );
}

// Labels for a list of phone numbers, fetched in one call.
export function useTrustScores(getToken, phones) {
  const [scores, setScores] = useState({});
  const key = [...new Set((phones || []).filter(Boolean))].sort().join('|');
  useEffect(() => {
    if (!key) return undefined;
    let live = true;
    clientApi(getToken, 'customer-scores', { method: 'POST', body: { phones: key.split('|').slice(0, 300) } })
      .then((s) => live && setScores((prev) => ({ ...prev, ...s })))
      .catch(() => {});
    return () => { live = false; };
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [key]);
  return scores;
}
