'use client';

// What the client wants done with an undelivered parcel (shipper advice). If
// a rider has the parcel they get an alert straight away; otherwise the hub
// sees it, and whoever handles the parcel next. The customer check suggests
// what is likely to work.

import { useState } from 'react';
import { clientApi } from '@/lib/clientApi';

const ACTIONS = [
  { key: 'reattempt', title: 'Try again', text: 'Deliver it again on the next run.' },
  { key: 'update_contact', title: 'New phone or address', text: 'Fix the contact details, then try again.' },
  { key: 'return', title: 'Return it', text: 'Stop trying and send it back to you.' },
];

const IC = 'w-full px-3 py-2.5 bg-gray-50 border border-gray-200 rounded-xl text-sm focus:outline-none focus:border-blue-500 focus:ring-2 focus:ring-blue-500/20';

// What the customer check suggests, in plain words.
const HINT = {
  green: ['bg-emerald-50 text-emerald-800', 'This customer usually accepts parcels: worth trying again.'],
  amber: ['bg-amber-50 text-amber-800', 'This customer has refused before or the address is unclear: confirm with them, then ask to try again.'],
  red: ['bg-red-50 text-red-800', 'This customer often refuses parcels: call them to confirm first, or ask for a return.'],
};

// onEditDetails: when given, "New phone or address" opens the full customer
// details form (EditCustomer) instead of the two fields here.
export default function InstructionForm({ trackingId, getToken, current, trust, onDone, onCancel, onEditDetails }) {
  const [action, setAction] = useState('reattempt');
  const [phone, setPhone] = useState('');
  const [address, setAddress] = useState('');
  const [note, setNote] = useState('');
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState(null);

  const submit = async (e) => {
    e.preventDefault();
    setBusy(true);
    setError(null);
    try {
      const body = { action, note: note || undefined };
      if (action === 'update_contact') Object.assign(body, { phone: phone || undefined, address: address || undefined });
      const saved = await clientApi(getToken, `parcels/${encodeURIComponent(trackingId)}/instruction`, { method: 'POST', body });
      onDone?.(saved);
    } catch (err) {
      setError(err.message);
    }
    setBusy(false);
  };

  return (
    <form onSubmit={submit} className="space-y-4">
      {current && (
        <p className="text-xs text-gray-500">
          Your earlier instruction (<strong>{current.label}</strong>) will be replaced.
        </p>
      )}
      {trust && HINT[trust.level] && (
        <p className={`text-sm px-3 py-2 rounded-xl ${HINT[trust.level][0]}`}>{HINT[trust.level][1]}</p>
      )}
      <fieldset className="grid sm:grid-cols-3 gap-2">
        <legend className="sr-only">What should EasyShip do?</legend>
        {ACTIONS.map((a) => (
          <label
            key={a.key}
            className={`cursor-pointer rounded-xl border p-3 transition-colors ${action === a.key ? 'border-blue-500 bg-blue-50 ring-2 ring-blue-500/20' : 'border-gray-200 hover:bg-gray-50'}`}
          >
            <input type="radio" name="action" value={a.key} checked={action === a.key} onChange={() => (a.key === 'update_contact' && onEditDetails ? onEditDetails() : setAction(a.key))} className="sr-only" />
            <span className={`block text-sm font-semibold ${a.key === 'return' ? 'text-red-700' : 'text-gray-900'}`}>{a.title}</span>
            <span className="block text-xs text-gray-500 mt-0.5">{a.text}</span>
          </label>
        ))}
      </fieldset>

      {action === 'update_contact' && (
        <div className="space-y-3">
          <label className="block">
            <span className="text-xs font-medium text-gray-700">New phone number</span>
            <input className={IC} type="tel" inputMode="tel" autoComplete="off" value={phone} onChange={(e) => setPhone(e.target.value)} placeholder="03001234567" />
          </label>
          <label className="block">
            <span className="text-xs font-medium text-gray-700">New address</span>
            <textarea className={IC + ' resize-none'} rows={2} value={address} onChange={(e) => setAddress(e.target.value)} placeholder="House #, street, area" />
          </label>
          <p className="text-xs text-gray-500">Fill in either or both. The parcel is updated straight away.</p>
        </div>
      )}

      <label className="block">
        <span className="text-xs font-medium text-gray-700">Note for the rider (optional)</span>
        <input className={IC} type="text" maxLength={500} value={note} onChange={(e) => setNote(e.target.value)} placeholder="e.g. Customer is home after 5 pm" />
      </label>

      {error && <p role="alert" className="text-sm text-red-700 bg-red-50 px-3 py-2 rounded-xl">{error}</p>}

      <p className="text-xs text-gray-500">
        If a rider has the parcel, they get an alert now and must call the customer before marking it attempted again.
        Follow it under <a href="/dashboard/requests" className="text-blue-600 hover:underline">Requests</a>.
      </p>

      <div className="flex gap-2 justify-end">
        {onCancel && (
          <button type="button" onClick={onCancel} className="px-4 py-2.5 text-sm font-medium text-gray-600 rounded-xl hover:bg-gray-100">Cancel</button>
        )}
        <button type="submit" disabled={busy} className={`px-5 py-2.5 text-sm font-semibold text-white rounded-xl disabled:opacity-50 ${action === 'return' ? 'bg-red-600 hover:bg-red-700' : 'bg-blue-600 hover:bg-blue-700'}`}>
          {busy ? 'Sending…' : action === 'return' ? 'Ask to return' : 'Send to EasyShip'}
        </button>
      </div>
    </form>
  );
}
