'use client';

// Edit the customer's details on an undelivered order: name, phone, second
// phone, address, area / landmark. Saving changes the order itself, so the
// rider app shows the new details at once, and asks EasyShip to try again.

import { useState } from 'react';
import { clientApi } from '@/lib/clientApi';

const IC = 'w-full px-3 py-2.5 bg-gray-50 border border-gray-200 rounded-xl text-sm focus:outline-none focus:border-blue-500 focus:bg-white focus:ring-2 focus:ring-blue-500/20';

const FIELDS = [
  { key: 'name', label: 'Customer name', type: 'text', auto: 'off' },
  { key: 'phone', label: 'Phone number', type: 'tel', placeholder: '03001234567' },
  { key: 'alternate_phone', label: 'Second phone (optional)', type: 'tel', placeholder: '03001234567' },
  { key: 'area', label: 'Area or landmark', type: 'text', placeholder: 'e.g. near Jamia Masjid, Block C' },
];

export default function EditCustomer({ trackingId, getToken, customer, onDone, onCancel }) {
  const start = {
    name: customer.name || '', phone: customer.phone || '', alternate_phone: customer.alt_phone || '',
    address: customer.address || '', area: customer.area || '',
  };
  const [f, setF] = useState(start);
  const [note, setNote] = useState('');
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState(null);
  const set = (k) => (e) => setF((x) => ({ ...x, [k]: e.target.value }));
  const changed = Object.keys(start).filter((k) => f[k].trim() && f[k].trim() !== start[k].trim());

  const submit = async (e) => {
    e.preventDefault();
    if (!changed.length) { setError('Change at least one detail first.'); return; }
    setBusy(true);
    setError(null);
    try {
      const body = { action: 'update_contact', note: note.trim() || undefined };
      for (const k of changed) body[k] = f[k].trim();
      const saved = await clientApi(getToken, `parcels/${encodeURIComponent(trackingId)}/instruction`, { method: 'POST', body });
      onDone?.(saved, {
        name: f.name.trim() || start.name, phone: f.phone.trim() || start.phone,
        alt_phone: f.alternate_phone.trim() || start.alternate_phone, address: f.address.trim() || start.address,
        area: f.area.trim() || start.area,
      });
    } catch (err) {
      setError(err.message);
    }
    setBusy(false);
  };

  return (
    <form onSubmit={submit} className="space-y-3">
      <p className="text-sm text-gray-600">
        Fix the customer&apos;s details. The rider sees the new details straight away, and we try delivering again.
      </p>
      <div className="grid sm:grid-cols-2 gap-3">
        {FIELDS.map((x) => (
          <label key={x.key} className="block">
            <span className="text-xs font-medium text-gray-700">{x.label}</span>
            <input className={IC} type={x.type} inputMode={x.type === 'tel' ? 'tel' : undefined} autoComplete="off"
              value={f[x.key]} onChange={set(x.key)} placeholder={x.placeholder} />
          </label>
        ))}
      </div>
      <label className="block">
        <span className="text-xs font-medium text-gray-700">Address</span>
        <textarea className={IC} rows={2} value={f.address} onChange={set('address')} placeholder="House, street, block" />
      </label>
      <label className="block">
        <span className="text-xs font-medium text-gray-700">Note for the rider (optional)</span>
        <input className={IC} value={note} onChange={(e) => setNote(e.target.value)} maxLength={500} placeholder="e.g. Customer is home after 5 pm" />
      </label>
      {error && <p className="text-sm text-red-600" role="alert">{error}</p>}
      <div className="flex flex-wrap items-center gap-2">
        <button type="submit" disabled={busy || !changed.length}
          className="px-4 py-2.5 bg-blue-600 text-white text-sm font-semibold rounded-xl hover:bg-blue-700 disabled:opacity-50 disabled:cursor-not-allowed">
          {busy ? 'Saving…' : 'Save and try again'}
        </button>
        <button type="button" onClick={onCancel} className="px-4 py-2.5 text-sm font-medium text-gray-600 hover:text-gray-900">Cancel</button>
        {changed.length > 0 && <span className="text-xs text-gray-500">Changing: {changed.map((k) => (k === 'alternate_phone' ? 'second phone' : k)).join(', ')}</span>}
      </div>
    </form>
  );
}
