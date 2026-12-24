'use client';

import { useState, useEffect, useRef } from 'react';
import Link from 'next/link';
import { useAuth } from '@/contexts/AuthContext';
import { loadProfile, isProfileComplete } from '@/lib/profile';
import { generateSampleCSV, parseCSV, CSV_COLUMNS } from '@/lib/csvParser';
import TrustBadge, { useTrustScores } from '@/components/TrustBadge';

const DELIVERY_CITIES = ['Islamabad', 'Rawalpindi'];

// ─── Single Booking ───────────────────────────────────────────────────────────

function SingleBooking({ profile, profileReady }) {
  const { getToken } = useAuth();
  const [isLoading, setIsLoading] = useState(false);
  const [result, setResult] = useState(null);
  const [showOptional, setShowOptional] = useState(false);
  const [form, setForm] = useState({
    customerName: '', customerPhone: '', customerCity: '',
    deliveryAddress: '', totalCollectionAmount: '', parcelWeight: '',
    alternatePhone: '', orderRefNumber: '', productName: '', prepaid: false,
  });

  const handleChange = (e) => {
    const { name, value, type, checked } = e.target;
    setForm(prev => ({ ...prev, [name]: type === 'checkbox' ? checked : value }));
  };

  // Customer's history across EasyShip, checked once the number looks complete.
  const [checkPhone, setCheckPhone] = useState('');
  useEffect(() => {
    const digits = form.customerPhone.replace(/\D/g, '');
    const t = setTimeout(() => setCheckPhone(digits.length >= 10 ? form.customerPhone : ''), 500);
    return () => clearTimeout(t);
  }, [form.customerPhone]);
  const phoneTrust = useTrustScores(getToken, checkPhone ? [checkPhone] : [])[checkPhone];

  const handleSubmit = async (e) => {
    e.preventDefault();
    if (!profileReady) return;
    setIsLoading(true);
    setResult(null);
    const payload = buildPayload(form, profile);
    try {
      const token = await getToken();
      const res = await fetch('/api/book', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json', 'Authorization': `Bearer ${token}` },
        body: JSON.stringify(payload),
      });
      const data = await res.json();
      if (res.ok) {
        setResult({ type: 'success', data });
        setForm({ customerName: '', customerPhone: '', customerCity: '', deliveryAddress: '', totalCollectionAmount: '', parcelWeight: '', alternatePhone: '', orderRefNumber: '', productName: '', prepaid: false });
      } else {
        setResult({ type: 'error', message: data.message || data.error || `Error ${res.status}` });
      }
    } catch (err) { setResult({ type: 'error', message: err.message }); }
    setIsLoading(false);
  };

  return (
    <form onSubmit={handleSubmit} className="space-y-4">
      {result?.type === 'success' && (
        <div className="p-4 bg-green-50 border border-green-200 rounded-xl text-green-800 text-sm">
          <p className="font-semibold text-base">Parcel booked!</p>
          {result.data?.tracking_id && <p className="mt-1">Tracking ID: <span className="font-mono font-bold text-lg">{result.data.tracking_id}</span></p>}
        </div>
      )}
      {result?.type === 'error' && (
        <div className="p-4 bg-red-50 border border-red-200 rounded-xl text-red-800 text-sm">{result.message}</div>
      )}

      <div className="bg-white rounded-2xl border border-gray-200 p-6 space-y-4">
        <div className="grid grid-cols-2 gap-4">
          <Field label="Customer Name" required><input className={IC} type="text" name="customerName" value={form.customerName} onChange={handleChange} placeholder="Full name" required /></Field>
          <Field label="Phone" required>
            <input className={IC} type="tel" name="customerPhone" value={form.customerPhone} onChange={handleChange} placeholder="+923001234567" required />
            {phoneTrust && <div className="mt-2"><TrustBadge trust={phoneTrust} full /></div>}
          </Field>
        </div>
        <Field label="City" required>
          <select className={IC} name="customerCity" value={form.customerCity} onChange={handleChange} required>
            <option value="">Select delivery city</option>
            {DELIVERY_CITIES.map(c => <option key={c}>{c}</option>)}
          </select>
        </Field>
        <Field label="Delivery Address" required><textarea className={IC + ' resize-none'} name="deliveryAddress" value={form.deliveryAddress} onChange={handleChange} rows={2} placeholder="House #, Street, Area" required /></Field>
        <div className="grid grid-cols-2 gap-4">
          <Field label="Amount (PKR)" required><input className={IC} type="number" name="totalCollectionAmount" value={form.totalCollectionAmount} onChange={handleChange} placeholder="2500" min="0" required /></Field>
          <Field label="Weight (kg)" required><input className={IC} type="number" step="0.01" name="parcelWeight" value={form.parcelWeight} onChange={handleChange} placeholder="0.5" min="0.01" required /></Field>
        </div>
      </div>

      <div className="bg-white rounded-2xl border border-gray-200 overflow-hidden">
        <button type="button" onClick={() => setShowOptional(s => !s)}
          className="w-full px-5 py-3.5 flex items-center justify-between hover:bg-gray-50 transition-colors text-sm">
          <span className="text-gray-500 font-medium">Optional: product name, order ref, alternate phone, prepaid</span>
          <svg className={`w-4 h-4 text-gray-400 transition-transform ${showOptional ? 'rotate-180' : ''}`} fill="none" viewBox="0 0 24 24" stroke="currentColor" strokeWidth={2}><path strokeLinecap="round" strokeLinejoin="round" d="M19 9l-7 7-7-7" /></svg>
        </button>
        {showOptional && (
          <div className="px-5 pb-5 space-y-4 border-t border-gray-100 pt-4">
            <div className="grid grid-cols-2 gap-4">
              <Field label="Product Name"><input className={IC} type="text" name="productName" value={form.productName} onChange={handleChange} placeholder="e.g. Fleece Jacket" /></Field>
              <Field label="Order Ref #"><input className={IC} type="text" name="orderRefNumber" value={form.orderRefNumber} onChange={handleChange} placeholder="ORD-001" /></Field>
            </div>
            <Field label="Alternate Phone"><input className={IC} type="tel" name="alternatePhone" value={form.alternatePhone} onChange={handleChange} placeholder="+923001234567" /></Field>
            <label className="flex items-center gap-2 cursor-pointer select-none">
              <input type="checkbox" name="prepaid" checked={form.prepaid} onChange={handleChange} className="w-4 h-4 rounded border-gray-300 text-blue-500" />
              <span className="text-sm text-gray-700">Prepaid (no cash collection)</span>
            </label>
          </div>
        )}
      </div>

      {profileReady && (
        <div className="px-4 py-3 bg-gray-50 rounded-xl border border-gray-200 text-xs text-gray-500 flex items-center justify-between">
          <span>Sending from: <strong className="text-gray-700">{profile.businessName}</strong> · {profile.city}</span>
          <Link href="/dashboard/profile" className="text-blue-500 hover:underline">Edit</Link>
        </div>
      )}

      <button type="submit" disabled={isLoading || !profileReady}
        className="w-full py-3.5 bg-blue-600 text-white font-semibold rounded-xl hover:bg-blue-700 transition-all disabled:opacity-50 flex items-center justify-center gap-2 shadow-lg shadow-blue-600/20">
        {isLoading ? <><div className="w-5 h-5 border-2 border-white/30 border-t-white rounded-full animate-spin" />Booking...</> : <>
          <svg className="w-5 h-5" fill="none" viewBox="0 0 24 24" stroke="currentColor" strokeWidth={2}><path strokeLinecap="round" strokeLinejoin="round" d="M5 13l4 4L19 7" /></svg>
          Book Parcel
        </>}
      </button>
    </form>
  );
}

// ─── Bulk Upload ──────────────────────────────────────────────────────────────

function BulkUpload({ profile, profileReady }) {
  const { getToken } = useAuth();
  const fileRef = useRef(null);
  const [rows, setRows] = useState(null);       // parsed rows
  const [parseErrors, setParseErrors] = useState([]);
  const [stage, setStage] = useState('upload'); // upload | preview | booking | done
  const [progress, setProgress] = useState({ done: 0, total: 0 });
  const [results, setResults] = useState([]);    // per-row results after booking

  const downloadSample = () => {
    const csv = generateSampleCSV();
    const blob = new Blob([csv], { type: 'text/csv' });
    const url = URL.createObjectURL(blob);
    const a = document.createElement('a');
    a.href = url; a.download = 'easyship_bulk_template.csv'; a.click();
    URL.revokeObjectURL(url);
  };

  const handleFile = (file) => {
    if (!file) return;
    const reader = new FileReader();
    reader.onload = (e) => {
      const { rows: parsed, errors } = parseCSV(e.target.result);
      setRows(parsed);
      setParseErrors(errors);
      setStage('preview');
    };
    reader.readAsText(file);
  };

  const handleDrop = (e) => {
    e.preventDefault();
    const file = e.dataTransfer.files[0];
    if (file?.name.endsWith('.csv')) handleFile(file);
  };

  const validRows = rows?.filter(r => r._errors.length === 0) || [];
  const trust = useTrustScores(getToken, stage === 'preview' ? (rows || []).map(r => r.customer_phone) : []);
  const riskyCount = validRows.filter(r => ['risky', 'caution'].includes(trust[r.customer_phone]?.label)).length;
  const errorRows = rows?.filter(r => r._errors.length > 0) || [];

  const handleConfirm = async () => {
    if (!profileReady || !validRows.length) return;
    setStage('booking');
    setProgress({ done: 0, total: validRows.length });
    const token = await getToken();
    const res = [];

    for (let i = 0; i < validRows.length; i++) {
      const row = validRows[i];
      const payload = buildPayload({
        customerName: row.customer_name,
        customerPhone: row.customer_phone,
        customerCity: row.city,
        deliveryAddress: row.delivery_address,
        totalCollectionAmount: row.amount,
        parcelWeight: row.weight,
        productName: row.product_name,
        orderRefNumber: row.order_ref,
        alternatePhone: row.alternate_phone,
        prepaid: row.prepaid,
      }, profile);

      try {
        const r = await fetch('/api/book', {
          method: 'POST',
          headers: { 'Content-Type': 'application/json', 'Authorization': `Bearer ${token}` },
          body: JSON.stringify(payload),
        });
        const data = await r.json();
        res.push(r.ok
          ? { row: row._rowNum, status: 'ok', tracking_id: data.tracking_id }
          : { row: row._rowNum, status: 'error', message: data.message || data.error || `Error ${r.status}` }
        );
      } catch (err) {
        res.push({ row: row._rowNum, status: 'error', message: err.message });
      }
      setProgress({ done: i + 1, total: validRows.length });
    }

    setResults(res);
    setStage('done');
  };

  const reset = () => { setRows(null); setParseErrors([]); setStage('upload'); setResults([]); if (fileRef.current) fileRef.current.value = ''; };

  if (stage === 'upload') return (
    <div className="space-y-5">
      {/* Column guide */}
      <div className="bg-white rounded-2xl border border-gray-200 p-5">
        <h3 className="font-semibold text-gray-900 mb-3 text-sm">CSV Columns</h3>
        <div className="grid grid-cols-2 gap-x-6 gap-y-1.5">
          {CSV_COLUMNS.map(c => (
            <div key={c.key} className="flex items-baseline gap-2 text-xs">
              <span className={`font-mono font-medium ${c.required ? 'text-gray-900' : 'text-gray-400'}`}>{c.key}</span>
              <span className={`text-[10px] px-1.5 py-0.5 rounded-full font-medium ${c.required ? 'bg-blue-50 text-blue-600' : 'bg-gray-100 text-gray-400'}`}>
                {c.required ? 'required' : 'optional'}
              </span>
            </div>
          ))}
        </div>
        <button onClick={downloadSample}
          className="mt-4 flex items-center gap-2 text-sm text-blue-600 font-medium hover:text-blue-700">
          <svg className="w-4 h-4" fill="none" viewBox="0 0 24 24" stroke="currentColor" strokeWidth={2}><path strokeLinecap="round" strokeLinejoin="round" d="M4 16v1a3 3 0 003 3h10a3 3 0 003-3v-1m-4-4l-4 4m0 0l-4-4m4 4V4" /></svg>
          Download sample CSV
        </button>
      </div>

      {/* Drop zone */}
      <div onDrop={handleDrop} onDragOver={e => e.preventDefault()}
        className="border-2 border-dashed border-gray-300 rounded-2xl p-10 flex flex-col items-center gap-3 hover:border-blue-400 hover:bg-blue-50/30 transition-colors cursor-pointer"
        onClick={() => fileRef.current?.click()}>
        <svg className="w-10 h-10 text-gray-300" fill="none" viewBox="0 0 24 24" stroke="currentColor" strokeWidth={1.5}><path strokeLinecap="round" strokeLinejoin="round" d="M9 13h6m-3-3v6m5 5H7a2 2 0 01-2-2V5a2 2 0 012-2h5.586a1 1 0 01.707.293l5.414 5.414a1 1 0 01.293.707V19a2 2 0 01-2 2z" /></svg>
        <div className="text-center">
          <p className="text-gray-700 font-medium">Drop your CSV here</p>
          <p className="text-gray-400 text-sm mt-1">or click to browse</p>
        </div>
        <input ref={fileRef} type="file" accept=".csv" className="hidden" onChange={e => handleFile(e.target.files[0])} />
      </div>
    </div>
  );

  if (stage === 'preview') return (
    <div className="space-y-4">
      {/* Summary bar */}
      <div className="flex items-center gap-4 flex-wrap">
        <div className="flex items-center gap-2 px-4 py-2 bg-green-50 border border-green-200 rounded-xl text-sm font-medium text-green-800">
          <svg className="w-4 h-4" fill="none" viewBox="0 0 24 24" stroke="currentColor" strokeWidth={2}><path strokeLinecap="round" strokeLinejoin="round" d="M5 13l4 4L19 7" /></svg>
          {validRows.length} ready to book
        </div>
        {errorRows.length > 0 && (
          <div className="flex items-center gap-2 px-4 py-2 bg-red-50 border border-red-200 rounded-xl text-sm font-medium text-red-800">
            <svg className="w-4 h-4" fill="none" viewBox="0 0 24 24" stroke="currentColor" strokeWidth={2}><path strokeLinecap="round" strokeLinejoin="round" d="M12 9v2m0 4h.01M12 3a9 9 0 110 18A9 9 0 0112 3z" /></svg>
            {errorRows.length} have errors (will be skipped)
          </div>
        )}
        {riskyCount > 0 && (
          <div className="flex items-center gap-2 px-4 py-2 bg-amber-50 border border-amber-200 rounded-xl text-sm font-medium text-amber-800">
            {riskyCount} customer{riskyCount > 1 ? 's have' : ' has'} refused parcels before
          </div>
        )}
        <button onClick={reset} className="ml-auto text-sm text-gray-400 hover:text-gray-600">Upload different file</button>
      </div>

      {/* Preview table */}
      <div className="bg-white rounded-2xl border border-gray-200 overflow-hidden">
        <div className="overflow-x-auto">
          <table className="w-full text-xs">
            <thead className="bg-gray-50 border-b border-gray-200">
              <tr>
                <th className="px-3 py-2.5 text-left text-gray-500 font-medium w-10">#</th>
                <th className="px-3 py-2.5 text-left text-gray-500 font-medium">Customer</th>
                <th className="px-3 py-2.5 text-left text-gray-500 font-medium">Phone</th>
                <th className="px-3 py-2.5 text-left text-gray-500 font-medium">City</th>
                <th className="px-3 py-2.5 text-left text-gray-500 font-medium">Address</th>
                <th className="px-3 py-2.5 text-left text-gray-500 font-medium">Amount</th>
                <th className="px-3 py-2.5 text-left text-gray-500 font-medium">Wt.</th>
                <th className="px-3 py-2.5 text-left text-gray-500 font-medium">Product</th>
                <th className="px-3 py-2.5 text-left text-gray-500 font-medium">Ref</th>
                <th className="px-3 py-2.5 text-left text-gray-500 font-medium">Status</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-gray-100">
              {rows.map((row) => (
                <tr key={row._rowNum} className={row._errors.length ? 'bg-red-50/60' : 'hover:bg-gray-50'}>
                  <td className="px-3 py-2 text-gray-400">{row._rowNum}</td>
                  <td className={`px-3 py-2 font-medium ${!row.customer_name ? 'text-red-500' : 'text-gray-900'}`}>{row.customer_name || '—'}</td>
                  <td className={`px-3 py-2 ${!row.customer_phone ? 'text-red-500' : 'text-gray-700'}`}>
                    <div>{row.customer_phone || '—'}</div>
                    <TrustBadge trust={trust[row.customer_phone]} />
                  </td>
                  <td className={`px-3 py-2 ${!row.city ? 'text-red-500' : 'text-gray-700'}`}>{row.city || '—'}</td>
                  <td className="px-3 py-2 text-gray-700 max-w-[180px] truncate">{row.delivery_address || <span className="text-red-500">—</span>}</td>
                  <td className={`px-3 py-2 ${!row.amount ? 'text-red-500' : 'text-gray-700'}`}>{row.amount ? `Rs. ${row.amount}` : '—'}</td>
                  <td className={`px-3 py-2 ${!row.weight ? 'text-red-500' : 'text-gray-700'}`}>{row.weight ? `${row.weight}kg` : '—'}</td>
                  <td className="px-3 py-2 text-gray-500">{row.product_name || '—'}</td>
                  <td className="px-3 py-2 text-gray-500">{row.order_ref || '—'}</td>
                  <td className="px-3 py-2">
                    {row._errors.length === 0
                      ? <span className="text-green-600 font-medium">✓</span>
                      : <span className="text-red-500" title={row._errors.join(', ')}>⚠ {row._errors[0]}</span>}
                  </td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      </div>

      {validRows.length > 0 && (
        <button onClick={handleConfirm} disabled={!profileReady}
          className="w-full py-3.5 bg-blue-600 text-white font-semibold rounded-xl hover:bg-blue-700 transition-all disabled:opacity-50 flex items-center justify-center gap-2 shadow-lg shadow-blue-600/20">
          <svg className="w-5 h-5" fill="none" viewBox="0 0 24 24" stroke="currentColor" strokeWidth={2}><path strokeLinecap="round" strokeLinejoin="round" d="M9 12l2 2 4-4M7 21h10a2 2 0 002-2V9l-5-5H7a2 2 0 00-2 2v12a2 2 0 002 2z" /></svg>
          Confirm & Book {validRows.length} Parcel{validRows.length > 1 ? 's' : ''}
        </button>
      )}
    </div>
  );

  if (stage === 'booking') return (
    <div className="bg-white rounded-2xl border border-gray-200 p-10 flex flex-col items-center gap-5">
      <div className="w-12 h-12 border-4 border-blue-500 border-t-transparent rounded-full animate-spin" />
      <div className="text-center">
        <p className="font-semibold text-gray-900">Booking parcels...</p>
        <p className="text-gray-500 text-sm mt-1">{progress.done} of {progress.total} done</p>
      </div>
      <div className="w-full max-w-xs bg-gray-100 rounded-full h-2">
        <div className="bg-blue-500 h-2 rounded-full transition-all" style={{ width: `${(progress.done / progress.total) * 100}%` }} />
      </div>
      <p className="text-xs text-gray-400">Please keep this page open</p>
    </div>
  );

  if (stage === 'done') {
    const booked = results.filter(r => r.status === 'ok');
    const failed = results.filter(r => r.status === 'error');
    return (
      <div className="space-y-4">
        <div className="bg-white rounded-2xl border border-gray-200 p-6">
          <div className="flex gap-4 mb-5">
            <div className="flex-1 p-4 bg-green-50 border border-green-200 rounded-xl text-center">
              <p className="text-2xl font-bold text-green-700">{booked.length}</p>
              <p className="text-sm text-green-600 mt-1">Booked successfully</p>
            </div>
            {failed.length > 0 && (
              <div className="flex-1 p-4 bg-red-50 border border-red-200 rounded-xl text-center">
                <p className="text-2xl font-bold text-red-700">{failed.length}</p>
                <p className="text-sm text-red-600 mt-1">Failed</p>
              </div>
            )}
          </div>

          <div className="space-y-2 max-h-72 overflow-y-auto">
            {results.map((r, i) => (
              <div key={i} className={`flex items-center justify-between px-4 py-2.5 rounded-xl text-sm ${r.status === 'ok' ? 'bg-green-50' : 'bg-red-50'}`}>
                <span className="text-gray-500">Row {r.row}</span>
                {r.status === 'ok'
                  ? <span className="font-mono font-semibold text-green-800">{r.tracking_id}</span>
                  : <span className="text-red-700">{r.message}</span>}
              </div>
            ))}
          </div>
        </div>

        <button onClick={reset}
          className="w-full py-3 border border-gray-200 rounded-xl text-gray-600 font-medium hover:bg-gray-50 transition-all text-sm">
          Upload another file
        </button>
      </div>
    );
  }
}

// ─── Helpers ──────────────────────────────────────────────────────────────────

const IC = "w-full px-3 py-2.5 bg-gray-50 border border-gray-200 rounded-xl focus:outline-none focus:border-blue-500 focus:ring-2 focus:ring-blue-500/20 text-sm";

function Field({ label, required, children }) {
  return (
    <div>
      <label className="block text-sm font-medium text-gray-700 mb-1">
        {label} {required && <span className="text-red-500">*</span>}
      </label>
      {children}
    </div>
  );
}

function buildPayload(form, profile) {
  return {
    customerName: form.customerName,
    customerPhone: form.customerPhone,
    customerCity: form.customerCity,
    deliveryAddress: form.deliveryAddress,
    totalCollectionAmount: parseFloat(form.totalCollectionAmount) || 0,
    parcelWeight: parseFloat(form.parcelWeight) || 0,
    supplierName: profile.businessName,
    supplierPhone: profile.contactPhone,
    supplierCity: profile.city,
    supplierAddress: profile.address,
    senderBusinessName: profile.businessName,
    alternateCustomerPhone: form.alternatePhone?.trim() || '',
    orderRefNumber: form.orderRefNumber?.trim() || '',
    productName: form.productName?.trim() || '',
    prepaid: !!form.prepaid,
    itemsQuantity: 1,
    deliveryArea: '',
    sku: '',
    productCode: '',
    transactionNotes: '',
    inventoryFlag: true,
  };
}

// ─── Page ─────────────────────────────────────────────────────────────────────

export default function BookParcelPage() {
  const [tab, setTab] = useState('single');
  const [profile, setProfile] = useState(null);

  useEffect(() => { setProfile(loadProfile()); }, []);

  const profileReady = isProfileComplete(profile);

  return (
    <div className="max-w-3xl mx-auto">
      <div className="mb-6">
        <h1 className="text-2xl font-bold text-gray-900">Book Parcel</h1>
        <p className="text-gray-500 text-sm mt-1">Single order or bulk upload via CSV</p>
      </div>

      {!profileReady && (
        <div className="mb-5 p-4 bg-amber-50 border border-amber-200 rounded-xl text-sm text-amber-800 flex items-start gap-3">
          <svg className="w-5 h-5 mt-0.5 flex-shrink-0" fill="none" viewBox="0 0 24 24" stroke="currentColor" strokeWidth={2}><path strokeLinecap="round" strokeLinejoin="round" d="M12 9v2m0 4h.01M12 3a9 9 0 110 18A9 9 0 0112 3z" /></svg>
          <span>Set up your <Link href="/dashboard/profile" className="font-semibold underline">Business Profile</Link> first — your pickup address is required for every label.</span>
        </div>
      )}

      {/* Tabs */}
      <div className="flex bg-gray-100 rounded-xl p-1 mb-6 w-fit">
        {[['single', 'Single Booking'], ['bulk', 'Bulk Upload (CSV)']].map(([key, label]) => (
          <button key={key} onClick={() => setTab(key)}
            className={`px-5 py-2 rounded-lg text-sm font-semibold transition-all ${tab === key ? 'bg-white text-gray-900 shadow' : 'text-gray-500 hover:text-gray-700'}`}>
            {label}
          </button>
        ))}
      </div>

      {tab === 'single'
        ? <SingleBooking profile={profile} profileReady={profileReady} />
        : <BulkUpload profile={profile} profileReady={profileReady} />}
    </div>
  );
}
