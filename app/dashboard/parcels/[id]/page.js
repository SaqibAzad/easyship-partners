'use client';

// ============================================
// PARCEL PAGE (/dashboard/parcels/[id])
// ============================================
// Everything about one parcel: where it is, its whole journey (booking,
// attempts, your requests, delivery, cash, invoice, payment), the customer,
// the cash, your instructions and delivery proof (each try: location, calls,
// recordings).
// ============================================

import { useCallback, useEffect, useState } from 'react';
import Link from 'next/link';
import { useAuth } from '@/contexts/AuthContext';
import { clientApi, formatWhen, rupees } from '@/lib/clientApi';
import { DeliveryProofView, TrackingHistory, useProof } from '@/components/DeliveryProof';
import InstructionForm from '@/components/InstructionForm';
import TrustBadge from '@/components/TrustBadge';
import OrderJourney from '@/components/OrderJourney';
import EditCustomer from '@/components/EditCustomer';

const STEPS = [
  { key: 'booked', label: 'Booked' },
  { key: 'in_transit', label: 'In transit' },
  { key: 'out_for_delivery', label: 'Out for delivery' },
  { key: 'end', label: 'Delivered' },
];

const STAGE_INDEX = { in_transit: 1, out_for_delivery: 2, attempted: 2, delivered: 3, returning: 3, returned: 3, cancelled: 0 };

const END = {
  delivered: { label: 'Delivered', cls: 'bg-emerald-600' },
  returning: { label: 'Returning to you', cls: 'bg-red-600' },
  returned: { label: 'Returned', cls: 'bg-red-600' },
  cancelled: { label: 'Cancelled', cls: 'bg-gray-500' },
  attempted: { label: 'Attempted', cls: 'bg-amber-500' },
};

function Stepper({ stage }) {
  const at = STAGE_INDEX[stage] ?? 1;
  const end = END[stage];
  return (
    <ol className="flex items-center gap-2" aria-label="Progress">
      {STEPS.map((s, i) => {
        const done = i <= at && stage !== 'cancelled';
        const label = i === 3 && ['returning', 'returned'].includes(stage) ? END[stage].label : s.label;
        const color = i === at && end ? end.cls : done ? 'bg-blue-600' : 'bg-gray-200';
        return (
          <li key={s.key} className="flex-1">
            <div className={`h-1.5 rounded-full ${color}`} />
            <p className={`mt-1.5 text-xs ${done ? 'text-gray-900 font-medium' : 'text-gray-400'}`}>
              {i === at && stage === 'attempted' ? 'Attempted' : label}
            </p>
          </li>
        );
      })}
    </ol>
  );
}

function Row({ k, v }) {
  if (v == null || v === '') return null;
  return (
    <div className="flex justify-between gap-4 py-1.5 text-sm">
      <dt className="text-gray-500">{k}</dt>
      <dd className="text-gray-900 text-right">{v}</dd>
    </div>
  );
}

export default function ParcelPage({ params }) {
  const id = decodeURIComponent(params.id);
  const { getToken } = useAuth();
  const [p, setP] = useState(null);
  const [error, setError] = useState(null);
  const [instructing, setInstructing] = useState(false);
  const [editing, setEditing] = useState(false);

  const load = useCallback(async () => {
    try {
      setP(await clientApi(getToken, `parcels/${encodeURIComponent(id)}/details`));
      setError(null);
    } catch (err) {
      setError(err.message);
    }
  }, [getToken, id]);

  useEffect(() => { load(); }, [load]);

  if (error) {
    return (
      <div className="bg-white rounded-2xl border border-gray-200 p-10 text-center">
        <p className="text-gray-700 font-medium">{error}</p>
        <Link href="/dashboard/orders" className="text-blue-600 text-sm hover:underline mt-2 inline-block">Back to orders</Link>
      </div>
    );
  }
  if (!p) return <div className="h-64 bg-white border border-gray-200 rounded-2xl animate-pulse" />;

  const open = p.instructions.find((i) => i.status === 'open');

  return (
    <div className="space-y-6">
      <div>
        <Link href="/dashboard/orders" className="text-sm text-gray-500 hover:text-gray-700">← Orders</Link>
        <div className="mt-2 flex flex-wrap items-end justify-between gap-3">
          <div>
            <h1 className="text-2xl font-bold text-gray-900 font-mono">{p.tracking_id}</h1>
            <p className="text-sm text-gray-500">
              {p.order_ref ? `Order ${p.order_ref} · ` : ''}Booked {formatWhen(p.booked_at)}
            </p>
          </div>
          <div className="flex items-center gap-2">
            <span className="px-3 py-1.5 rounded-xl bg-slate-900 text-white text-sm font-semibold">{p.status}</span>
            {p.airway_bill_url && (
              <a href={p.airway_bill_url} target="_blank" rel="noopener noreferrer" className="px-3 py-1.5 rounded-xl border border-gray-200 bg-white text-sm font-medium hover:bg-gray-50">
                Airway bill
              </a>
            )}
          </div>
        </div>
      </div>

      <section className="bg-white rounded-2xl border border-gray-200 p-5">
        <Stepper stage={p.stage} />
        <div className="mt-4 grid grid-cols-3 gap-3 text-center">
          <div><p className="text-xl font-bold tabular-nums">{p.attempts}</p><p className="text-xs text-gray-500">Delivery attempts</p></div>
          <div><p className="text-xl font-bold tabular-nums">{p.days_to_deliver ?? '—'}</p><p className="text-xs text-gray-500">Days to deliver</p></div>
          <div><p className="text-xl font-bold tabular-nums">{p.delivered_at ? formatWhen(p.delivered_at) : '—'}</p><p className="text-xs text-gray-500">Delivered</p></div>
        </div>
      </section>

      <div className={`grid gap-6 items-start ${p.journey?.length ? 'lg:grid-cols-3' : ''}`}>
      {p.journey?.length > 0 && <div className="lg:col-span-2"><OrderJourney steps={p.journey} /></div>}
      <div className={`grid gap-6 ${p.journey?.length ? '' : 'md:grid-cols-3'}`}>
        <section className="bg-white rounded-2xl border border-gray-200 p-5">
          <div className="flex items-center justify-between gap-2 mb-2">
            <h2 className="font-semibold text-gray-900">Customer</h2>
            {p.can_instruct && !editing && (
              <button onClick={() => { setEditing(true); setInstructing(false); }} className="text-sm font-semibold text-blue-600 hover:text-blue-800">
                Edit
              </button>
            )}
          </div>
          <dl>
            <Row k="Name" v={p.customer.name} />
            <Row k="Phone" v={p.customer.phone} />
            <Row k="Other phone" v={p.customer.alt_phone} />
            <Row k="City" v={p.customer.city} />
            <Row k="Area" v={p.customer.area} />
          </dl>
          {p.customer.address && <p className="text-sm text-gray-700 mt-2">{p.customer.address}</p>}
          {p.trust && <div className="mt-3"><TrustBadge trust={p.trust} full /></div>}
        </section>

        <section className="bg-white rounded-2xl border border-gray-200 p-5">
          <h2 className="font-semibold text-gray-900 mb-2">Cash</h2>
          <p className="text-2xl font-bold tabular-nums">{p.cod.prepaid ? 'Prepaid' : rupees(p.cod.amount)}</p>
          <dl className="mt-2">
            <Row k="Status" v={p.cod.state || (p.cod.prepaid ? 'Nothing to collect' : 'Not collected yet')} />
            <Row k="Paid online" v={p.cod.online_amount ? rupees(p.cod.online_amount) : null} />
            <Row k="Collected" v={p.cod.collected_at ? formatWhen(p.cod.collected_at) : null} />
          </dl>
        </section>

        <section className="bg-white rounded-2xl border border-gray-200 p-5">
          <h2 className="font-semibold text-gray-900 mb-2">Item</h2>
          <dl>
            <Row k="Item" v={p.item.description} />
            <Row k="Quantity" v={p.item.quantity} />
            <Row k="Weight" v={p.item.weight ? `${p.item.weight} kg` : null} />
            <Row k="Notes" v={p.item.notes} />
          </dl>
        </section>
      </div>
      </div>

      {editing && (
        <section className="bg-white rounded-2xl border border-blue-200 p-5">
          <h2 className="font-semibold text-gray-900 mb-3">Edit customer details</h2>
          <EditCustomer trackingId={p.tracking_id} getToken={getToken} customer={p.customer}
            onCancel={() => setEditing(false)} onDone={() => { setEditing(false); load(); }} />
        </section>
      )}

      {(p.can_instruct || p.instructions.length > 0) && (
        <section className="bg-white rounded-2xl border border-gray-200 p-5">
          <div className="flex items-center justify-between gap-3 mb-3">
            <h2 className="font-semibold text-gray-900">Your instructions</h2>
            {p.can_instruct && !instructing && (
              <button onClick={() => setInstructing(true)} className="px-4 py-2 bg-blue-600 text-white text-sm font-semibold rounded-xl hover:bg-blue-700">
                {open ? 'Change instruction' : 'Give an instruction'}
              </button>
            )}
          </div>
          {instructing && (
            <div className="mb-4">
              <InstructionForm trackingId={p.tracking_id} getToken={getToken} current={open} trust={p.trust}
                onEditDetails={() => { setInstructing(false); setEditing(true); }}
                onCancel={() => setInstructing(false)} onDone={() => { setInstructing(false); load(); }} />
            </div>
          )}
          {p.instructions.length === 0 ? (
            <p className="text-sm text-gray-500">Tell the rider to try again, use a new phone or address, or return the parcel.</p>
          ) : (
            <ul className="divide-y divide-gray-100">
              {p.instructions.map((i) => (
                <li key={i.id} className="py-2.5 flex flex-wrap items-center justify-between gap-2 text-sm">
                  <div>
                    <span className="font-medium text-gray-900">{i.label}</span>
                    {i.phone && <span className="text-gray-600"> · {i.phone}</span>}
                    {i.address && <span className="text-gray-600"> · {i.address}</span>}
                    {i.note && <span className="text-gray-500"> · “{i.note}”</span>}
                    <span className="block text-xs text-gray-400">{formatWhen(i.created_at)}</span>
                  </div>
                  <span className={`text-xs font-semibold px-2 py-1 rounded-lg ${
                    i.status === 'open' ? 'bg-blue-50 text-blue-700' : i.status === 'done' ? 'bg-emerald-50 text-emerald-700' : 'bg-gray-100 text-gray-500'}`}>
                    {i.status === 'open' ? (i.rider_seen ? 'Rider saw it' : i.hub_seen ? 'Hub saw it' : 'Sent to EasyShip')
                      : i.status === 'done' ? `Done · ${i.done_status}` : 'Replaced'}
                  </span>
                </li>
              ))}
            </ul>
          )}
        </section>
      )}

      <ProofAndTracking trackingId={p.tracking_id} getToken={getToken} withHistory={!p.journey?.length} />
    </div>
  );
}


// Delivery proof and (without a journey) tracking history, side by side, from one load.
function ProofAndTracking({ trackingId, getToken, withHistory = true }) {
  const { proof, error, updatedAt } = useProof(trackingId, getToken);
  if (error === 'hidden') return null;
  if (!proof) {
    return error ? <p className="text-sm text-red-600">{error}</p> : null;
  }
  if (!withHistory) {  // the order journey above already lists every status
    return (
      <section className="bg-white rounded-2xl border border-gray-200 p-5">
        <DeliveryProofView proof={proof} getToken={getToken} updatedAt={updatedAt} />
      </section>
    );
  }
  return (
    <div className="grid lg:grid-cols-3 gap-6 items-start">
      <section className="lg:col-span-2 bg-white rounded-2xl border border-gray-200 p-5">
        <DeliveryProofView proof={proof} getToken={getToken} updatedAt={updatedAt} />
      </section>
      <section className="bg-white rounded-2xl border border-gray-200 p-5">
        <TrackingHistory events={proof.events} />
      </section>
    </div>
  );
}
