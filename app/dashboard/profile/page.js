'use client';

import { useState, useEffect } from 'react';
import { useAuth } from '@/contexts/AuthContext';
import { loadProfile, saveProfile } from '@/lib/profile';

const CITIES = ['Islamabad', 'Rawalpindi', 'Karachi', 'Lahore', 'Faisalabad',
  'Multan', 'Peshawar', 'Quetta', 'Sialkot', 'Gujranwala',
  'Hyderabad', 'Bahawalpur', 'Sargodha', 'Abbottabad', 'Sukkur'];

export default function ProfilePage() {
  const { user } = useAuth();
  const [saved, setSaved] = useState(false);
  const [form, setForm] = useState({
    businessName: '',
    contactPhone: '',
    city: 'Faisalabad',
    address: '',
  });

  useEffect(() => {
    const profile = loadProfile();
    if (profile) {
      setForm(profile);
    } else if (user?.displayName) {
      setForm(prev => ({ ...prev, businessName: user.displayName }));
    }
  }, [user]);

  const handleChange = (e) => {
    const { name, value } = e.target;
    setForm(prev => ({ ...prev, [name]: value }));
    setSaved(false);
  };

  const handleSubmit = (e) => {
    e.preventDefault();
    saveProfile(form);
    setSaved(true);
  };

  const isComplete = !!(form.businessName && form.contactPhone && form.city && form.address);

  return (
    <div className="max-w-xl mx-auto">
      <div className="mb-6">
        <h1 className="text-2xl font-bold text-gray-900">Business Profile</h1>
        <p className="text-gray-500 text-sm mt-1">
          Set your pickup and return address once — it's used on every parcel label automatically.
        </p>
      </div>

      {!isComplete && (
        <div className="mb-5 p-4 bg-amber-50 border border-amber-200 rounded-xl text-amber-800 text-sm">
          <strong>Profile incomplete.</strong> Fill in all fields below before booking parcels.
        </div>
      )}

      <form onSubmit={handleSubmit} className="bg-white rounded-2xl border border-gray-200 p-6 space-y-5">
        <div>
          <label className="block text-sm font-medium text-gray-700 mb-1">
            Business / Shop Name <span className="text-red-500">*</span>
          </label>
          <input
            type="text"
            name="businessName"
            value={form.businessName}
            onChange={handleChange}
            className="w-full px-3 py-2.5 bg-gray-50 border border-gray-200 rounded-xl focus:outline-none focus:border-blue-500 focus:ring-2 focus:ring-blue-500/20 text-sm"
            placeholder="e.g. FactoryPrice.PK"
            required
          />
          <p className="text-xs text-gray-400 mt-1">This name appears on the parcel label as the sender.</p>
        </div>

        <div>
          <label className="block text-sm font-medium text-gray-700 mb-1">
            Contact Phone <span className="text-red-500">*</span>
          </label>
          <input
            type="tel"
            name="contactPhone"
            value={form.contactPhone}
            onChange={handleChange}
            className="w-full px-3 py-2.5 bg-gray-50 border border-gray-200 rounded-xl focus:outline-none focus:border-blue-500 focus:ring-2 focus:ring-blue-500/20 text-sm"
            placeholder="+923001234567"
            required
          />
        </div>

        <div>
          <label className="block text-sm font-medium text-gray-700 mb-1">
            City <span className="text-red-500">*</span>
          </label>
          <select
            name="city"
            value={form.city}
            onChange={handleChange}
            className="w-full px-3 py-2.5 bg-gray-50 border border-gray-200 rounded-xl focus:outline-none focus:border-blue-500 focus:ring-2 focus:ring-blue-500/20 text-sm"
            required
          >
            {CITIES.map(c => <option key={c} value={c}>{c}</option>)}
          </select>
        </div>

        <div>
          <label className="block text-sm font-medium text-gray-700 mb-1">
            Pickup / Return Address <span className="text-red-500">*</span>
          </label>
          <textarea
            name="address"
            value={form.address}
            onChange={handleChange}
            rows={3}
            className="w-full px-3 py-2.5 bg-gray-50 border border-gray-200 rounded-xl focus:outline-none focus:border-blue-500 focus:ring-2 focus:ring-blue-500/20 resize-none text-sm"
            placeholder="House #, Street, Block, Area"
            required
          />
          <p className="text-xs text-gray-400 mt-1">Used as both the pickup address and return address on the label.</p>
        </div>

        <div className="pt-1">
          <button
            type="submit"
            className="w-full py-3 bg-blue-600 text-white font-semibold rounded-xl hover:bg-blue-700 transition-all flex items-center justify-center gap-2"
          >
            {saved ? (
              <>
                <svg className="w-5 h-5 text-green-300" fill="none" viewBox="0 0 24 24" stroke="currentColor" strokeWidth={2}>
                  <path strokeLinecap="round" strokeLinejoin="round" d="M5 13l4 4L19 7" />
                </svg>
                Saved!
              </>
            ) : 'Save Profile'}
          </button>
        </div>
      </form>

      {isComplete && (
        <div className="mt-4 p-4 bg-gray-50 rounded-xl border border-gray-200 text-sm text-gray-600">
          <p className="font-medium text-gray-800 mb-1">What goes on your parcel label:</p>
          <p><span className="text-gray-400">Sender:</span> {form.businessName}</p>
          <p><span className="text-gray-400">Pickup from:</span> {form.address}, {form.city}</p>
          <p><span className="text-gray-400">Return to:</span> {form.address}, {form.city}</p>
        </div>
      )}
    </div>
  );
}
