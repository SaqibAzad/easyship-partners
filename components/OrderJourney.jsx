'use client';

// One parcel's whole journey, oldest first: booking, every status, failed
// attempts with their reason, the rider's calls, your requests and who saw
// them, the cash on its way to EasyShip, the invoice and the payment. The
// last step can be the one expected next (shown dashed).

import Link from 'next/link';
import { formatWhen } from '@/lib/clientApi';

const ICON = {
  booked: 'M20 7l-8-4-8 4m16 0l-8 4m8-4v10l-8 4m0-10L4 7m8 4v10M4 7v10l8 4',
  status: 'M13 16V6a1 1 0 00-1-1H4a1 1 0 00-1 1v10m10 0h-9m9 0h2m6 0h1a1 1 0 001-1v-3.65a1 1 0 00-.22-.62l-3.48-4.35A1 1 0 0017.52 6H14m2 10a2 2 0 11-4 0m4 0a2 2 0 10-4 0M7 16a2 2 0 11-4 0m4 0a2 2 0 10-4 0',
  attempted: 'M12 9v2m0 4h.01M10.3 3.9L1.8 18a2 2 0 001.7 3h17a2 2 0 001.7-3L13.7 3.9a2 2 0 00-3.4 0z',
  call: 'M3 5a2 2 0 012-2h3.28a1 1 0 01.95.68l1.5 4.49a1 1 0 01-.5 1.21l-2.26 1.13a11.04 11.04 0 005.52 5.52l1.13-2.26a1 1 0 011.21-.5l4.49 1.5a1 1 0 01.68.95V19a2 2 0 01-2 2h-1C9.72 21 3 14.28 3 6V5z',
  request: 'M8 10h.01M12 10h.01M16 10h.01M9 16H5a2 2 0 01-2-2V6a2 2 0 012-2h14a2 2 0 012 2v8a2 2 0 01-2 2h-5l-5 5v-5z',
  request_seen: 'M15 12a3 3 0 11-6 0 3 3 0 016 0zM2.46 12C3.73 7.94 7.52 5 12 5c4.48 0 8.27 2.94 9.54 7-1.27 4.06-5.06 7-9.54 7-4.48 0-8.27-2.94-9.54-7z',
  cash: 'M17 9V7a2 2 0 00-2-2H5a2 2 0 00-2 2v6a2 2 0 002 2h2m2 4h10a2 2 0 002-2v-6a2 2 0 00-2-2H9a2 2 0 00-2 2v6a2 2 0 002 2zm7-5a2 2 0 11-4 0 2 2 0 014 0z',
  invoice: 'M9 12h6m-6 4h6m2 5H7a2 2 0 01-2-2V5a2 2 0 012-2h5.59a1 1 0 01.7.29l5.42 5.42a1 1 0 01.29.7V19a2 2 0 01-2 2z',
  paid: 'M5 13l4 4L19 7',
};

const TONE = {
  good: 'bg-emerald-600 text-white',
  warn: 'bg-amber-500 text-white',
  bad: 'bg-rose-600 text-white',
  muted: 'bg-gray-200 text-gray-600',
  info: 'bg-slate-800 text-white',
  request: 'bg-blue-600 text-white',
  money: 'bg-indigo-600 text-white',
};

export default function OrderJourney({ steps }) {
  if (!steps?.length) return null;
  return (
    <section className="bg-white rounded-2xl border border-gray-200 p-5">
      <h2 className="font-semibold text-gray-900">Order journey</h2>
      <p className="text-sm text-gray-500 mb-4">Everything that happened to this order, from booking to payment.</p>
      <ol className="relative">
        {steps.map((s, i) => {
          const last = i === steps.length - 1;
          return (
            <li key={`${s.kind}-${i}`} className="relative flex gap-3 pb-5 last:pb-0">
              {!last && <span aria-hidden="true" className={`absolute left-[15px] top-8 bottom-0 w-px ${steps[i + 1]?.pending ? 'border-l border-dashed border-gray-300' : 'bg-gray-200'}`} />}
              <span className={`relative z-10 w-8 h-8 shrink-0 rounded-full flex items-center justify-center ${
                s.pending ? 'bg-white border-2 border-dashed border-gray-300 text-gray-400' : TONE[s.tone] || TONE.info}`}>
                <svg className="w-4 h-4" fill="none" viewBox="0 0 24 24" stroke="currentColor" strokeWidth={2} aria-hidden="true">
                  <path strokeLinecap="round" strokeLinejoin="round" d={ICON[s.kind] || ICON.status} />
                </svg>
              </span>
              <div className="min-w-0 pt-1">
                <p className={`text-sm font-semibold ${s.pending ? 'text-gray-500' : 'text-gray-900'}`}>
                  {s.title}
                  {s.pending && <span className="ml-2 text-[11px] font-semibold text-gray-500 bg-gray-100 px-1.5 py-0.5 rounded">Next</span>}
                </p>
                {s.detail && <p className="text-sm text-gray-600 break-words">{s.detail}</p>}
                <p className="text-xs text-gray-400 mt-0.5">
                  {s.at ? formatWhen(s.at) : 'Not yet'}
                  {s.kind === 'attempted' && s.located != null && (s.located ? ' · rider location recorded' : ' · location not recorded')}
                  {s.invoice_id && (
                    <> · <Link href="/dashboard/payments?tab=invoices" className="text-blue-600 hover:underline">See invoices</Link></>
                  )}
                </p>
              </div>
            </li>
          );
        })}
      </ol>
    </section>
  );
}
