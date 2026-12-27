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

// The four groups a client filters and sorts by, best first. Each always shows
// its name, so the colour is never the only cue.
export const CHECK_LEVELS = [
  { key: 'green', label: 'Good history', hint: 'Usually accept their parcels', dot: 'bg-emerald-500' },
  { key: 'new', label: 'New customers', hint: 'No delivery history yet', dot: 'bg-gray-400' },
  { key: 'amber', label: 'Check first', hint: 'Refused before, or the address needs a house number', dot: 'bg-amber-500' },
  { key: 'red', label: 'Often refuse', hint: 'Call to confirm or ask for advance payment', dot: 'bg-red-500' },
];
const RANK = { trusted: 0, good: 1, new: 2, check: 3, unknown: 3, caution: 4, risky: 5 };
const LEVEL_OF = { trusted: 'green', good: 'green', new: 'new', check: 'amber', caution: 'amber', unknown: 'amber', risky: 'red' };

// The group a check belongs to ('' when there is none).
export const levelOf = (trust) => (trust ? trust.level || LEVEL_OF[trust.label] || 'new' : '');
// 0 for the best customer up to 5 for the riskiest; 6 when unknown.
export const rankOf = (trust) => (trust && trust.label in RANK ? RANK[trust.label] : 6);
export const levelName = (key) => CHECK_LEVELS.find((l) => l.key === key)?.label || '';
// The badge's short wording, for CSVs.
export const shortLabel = (trust) => (trust ? SHORT[trust.label] || trust.label : '');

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
