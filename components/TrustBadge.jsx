'use client';

// A customer's delivery history across EasyShip, as a label only: never counts
// or percentages.

import { useEffect, useRef, useState } from 'react';
import { clientApi } from '@/lib/clientApi';

const TONES = {
  good: { cls: 'bg-emerald-50 text-emerald-800 border-emerald-200', icon: 'M5 13l4 4L19 7' },
  warn: { cls: 'bg-amber-50 text-amber-800 border-amber-200', icon: 'M12 9v2m0 4h.01M10.3 3.9L1.8 18a2 2 0 001.7 3h17a2 2 0 001.7-3L13.7 3.9a2 2 0 00-3.4 0z' },
  bad: { cls: 'bg-red-50 text-red-800 border-red-200', icon: 'M12 9v2m0 4h.01M10.3 3.9L1.8 18a2 2 0 001.7 3h17a2 2 0 001.7-3L13.7 3.9a2 2 0 00-3.4 0z' },
  neutral: { cls: 'bg-gray-50 text-gray-600 border-gray-200', icon: 'M13 16h-1v-4h-1m1-4h.01M21 12a9 9 0 11-18 0 9 9 0 0118 0z' },
};

const SHORT = {
  trusted: 'Trusted', good: 'Good history', caution: 'Refused before', risky: 'Often refuses',
  new: 'New customer', unknown: 'Check number', check: 'Check first',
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

// What to do for each group, shown when the badge is opened.
const ADVICE = {
  green: 'Usually accepts parcels. Safe to send.',
  new: 'No delivery history with EasyShip yet.',
  amber: 'Call the customer to confirm the order and full address before sending.',
  red: 'Often refuses parcels. Call to confirm first, or ask for advance payment.',
};

export default function TrustBadge({ trust, full = false }) {
  const [open, setOpen] = useState(null); // where the panel goes, or null when closed
  const box = useRef(null);
  useEffect(() => {
    if (!open) return undefined;
    const close = (e) => {
      if (e.type === 'keydown' ? e.key === 'Escape' : !box.current?.contains(e.target)) setOpen(null);
    };
    document.addEventListener('mousedown', close);
    document.addEventListener('keydown', close);
    const shut = () => setOpen(null);
    window.addEventListener('scroll', shut, true);
    window.addEventListener('resize', shut);
    return () => {
      window.removeEventListener('scroll', shut, true);
      window.removeEventListener('resize', shut);
      document.removeEventListener('mousedown', close);
      document.removeEventListener('keydown', close);
    };
  }, [open]);
  const toggle = (e) => {
    if (open) return setOpen(null);
    // Fixed position, so a scrolling table never clips it.
    const r = e.currentTarget.getBoundingClientRect();
    const below = window.innerHeight - r.bottom > 200;
    return setOpen({
      left: Math.max(8, Math.min(r.left, window.innerWidth - 296)),
      ...(below ? { top: r.bottom + 6 } : { bottom: window.innerHeight - r.top + 6 }),
    });
  };
  if (!trust) return null;
  const tone = TONES[trust.tone] || TONES.neutral;
  const icon = (
    <svg className={full ? 'w-4 h-4 shrink-0' : 'w-3.5 h-3.5 shrink-0'} fill="none" viewBox="0 0 24 24" stroke="currentColor" strokeWidth={2} aria-hidden="true">
      <path strokeLinecap="round" strokeLinejoin="round" d={tone.icon} />
    </svg>
  );
  if (full) {
    return (
      <span className={`inline-flex items-center gap-1 border rounded-lg font-medium px-3 py-2 text-sm ${tone.cls}`}>
        {icon}{trust.message}
      </span>
    );
  }
  const name = SHORT[trust.label] || trust.label;
  const level = levelOf(trust);
  return (
    <span ref={box} className="relative inline-block">
      <button type="button" onClick={toggle} aria-expanded={!!open}
        className={`inline-flex items-center gap-1 border rounded-lg font-medium px-2 py-0.5 text-xs whitespace-nowrap cursor-pointer hover:brightness-95 ${tone.cls}`}>
        {icon}{name}
        <svg className="w-3 h-3 opacity-60" fill="none" viewBox="0 0 24 24" stroke="currentColor" strokeWidth={2.5} aria-hidden="true">
          <path strokeLinecap="round" strokeLinejoin="round" d="M19 9l-7 7-7-7" />
        </svg>
      </button>
      {open && (
        <span role="dialog" style={{ position: 'fixed', ...open }} className="z-50 w-72 rounded-xl border border-gray-200 bg-white p-3 shadow-lg text-left">
          <span className="block text-xs font-semibold text-gray-500 uppercase tracking-wide">Customer check</span>
          <span className="block text-sm font-semibold text-gray-900 mt-0.5">{name}</span>
          {trust.message && <span className="block text-sm text-gray-700 mt-1">{trust.message}</span>}
          {ADVICE[level] && <span className="block text-xs text-gray-500 mt-2">{ADVICE[level]}</span>}
          <span className="block text-[11px] text-gray-400 mt-2">Based on this customer&apos;s deliveries across EasyShip, checked when the order was booked.</span>
        </span>
      )}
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
