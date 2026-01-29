'use client';

// ============================================
// BOOK PARCEL PAGE
// ============================================
// Form for booking new parcels
// ============================================

import { useState } from 'react';

export default function BookParcelPage() {
  const [isLoading, setIsLoading] = useState(false);
  const [result, setResult] = useState(null);

  // Form state - initial values for testing
  const [formData, setFormData] = useState({
    // Required fields
    customerName: 'Test Customer',
    customerPhone: '+923165893850',
    customerCity: 'Islamabad',
    deliveryAddress: 'Test address, street 1, house 123',
    supplierName: 'A.B Trader',
    supplierPhone: '+923060007725',
    supplierCity: 'Faisalabad',
    supplierAddress: 'Sir sayed town B block street 23 house 1088',
    totalCollectionAmount: 2500,
    parcelWeight: 0.45,
    // Optional fields
    orderRefNumber: 'Test-001',
    alternateCustomerPhone: '',
    deliveryArea: 'Other',
    senderBusinessName: '',
    productName: "1 Pc Men's Fleece Printed Zipper Jacket",
    itemsQuantity: 1,
    sku: '',
    productCode: '',
    transactionNotes: '',
    prepaid: false,
    inventoryFlag: true,
  });

  // Handle input change
  const handleChange = (e) => {
    const { name, value, type, checked } = e.target;
    setFormData(prev => ({
      ...prev,
      [name]: type === 'checkbox' ? checked : value
    }));
  };

  // Handle form submit
  const handleSubmit = async (e) => {
    e.preventDefault();
    setIsLoading(true);
    setResult(null);

    // Prepare payload - null for empty strings, 0 for empty numbers
    const payload = {
      // Required fields
      customerName: formData.customerName,
      customerPhone: formData.customerPhone,
      customerCity: formData.customerCity,
      deliveryAddress: formData.deliveryAddress,
      supplierName: formData.supplierName,
      supplierPhone: formData.supplierPhone,
      supplierCity: formData.supplierCity,
      supplierAddress: formData.supplierAddress,
      totalCollectionAmount: parseFloat(formData.totalCollectionAmount) || 0,
      parcelWeight: parseFloat(formData.parcelWeight) || 0,
      // Optional fields - empty string if empty (API doesn't accept null)
      orderRefNumber: formData.orderRefNumber?.trim() || '',
      alternateCustomerPhone: formData.alternateCustomerPhone?.trim() || '',
      deliveryArea: formData.deliveryArea?.trim() || '',
      senderBusinessName: formData.senderBusinessName?.trim() || '',
      productName: formData.productName?.trim() || '',
      itemsQuantity: parseInt(formData.itemsQuantity) || 1,
      sku: formData.sku?.trim() || '',
      productCode: formData.productCode?.trim() || '',
      transactionNotes: formData.transactionNotes?.trim() || '',
      prepaid: formData.prepaid,
      inventoryFlag: formData.inventoryFlag,
    };

    try {
      // Call OUR API route (which proxies to external API)
      const response = await fetch('/api/book', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify(payload),
      });

      const data = await response.json();

      if (response.ok) {
        setResult({ type: 'success', message: 'Parcel booked successfully!', data });
      } else {
        setResult({ type: 'error', message: data.message || data.error || 'Failed to book parcel', data });
      }
    } catch (error) {
      setResult({ type: 'error', message: error.message });
    }

    setIsLoading(false);
  };

  return (
    <div>
      {/* Page Header */}
      <div className="mb-6">
        <h1 className="text-2xl font-bold text-gray-900">Book New Parcel</h1>
        <p className="text-gray-500">Fill in the shipment details to create a new booking</p>
      </div>

      {/* Result Message */}
      {result && (
        <div className={`mb-6 p-4 rounded-xl ${result.type === 'success'
          ? 'bg-green-50 text-green-800 border border-green-200'
          : 'bg-red-50 text-red-800 border border-red-200'
          }`}>
          <p className="font-medium">{result.message}</p>
          {result.data?.tracking_id && (
            <p className="mt-1 text-sm">Tracking ID: <span className="font-mono">{result.data.tracking_id}</span></p>
          )}
        </div>
      )}

      <form onSubmit={handleSubmit} className="space-y-6">
        {/* Customer Information */}
        <div className="bg-white rounded-2xl border border-gray-200 p-6">
          <div className="flex items-center gap-3 mb-4 pb-4 border-b border-gray-100">
            <div className="w-10 h-10 bg-blue-50 rounded-xl flex items-center justify-center">
              <svg className="w-5 h-5 text-blue-500" fill="none" viewBox="0 0 24 24" stroke="currentColor" strokeWidth={2}>
                <path strokeLinecap="round" strokeLinejoin="round" d="M16 7a4 4 0 11-8 0 4 4 0 018 0zM12 14a7 7 0 00-7 7h14a7 7 0 00-7-7z" />
              </svg>
            </div>
            <h2 className="text-lg font-semibold text-gray-900">Customer Information</h2>
          </div>

          <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
            <div>
              <label className="block text-sm font-medium text-gray-700 mb-1">
                Customer Name <span className="text-red-500">*</span>
              </label>
              <input
                type="text"
                name="customerName"
                value={formData.customerName}
                onChange={handleChange}
                className="w-full px-4 py-2.5 bg-gray-50 border border-gray-200 rounded-xl focus:outline-none focus:border-blue-500 focus:ring-2 focus:ring-blue-500/20"
                required
              />
            </div>

            <div>
              <label className="block text-sm font-medium text-gray-700 mb-1">
                Phone Number <span className="text-red-500">*</span>
              </label>
              <input
                type="tel"
                name="customerPhone"
                value={formData.customerPhone}
                onChange={handleChange}
                className="w-full px-4 py-2.5 bg-gray-50 border border-gray-200 rounded-xl focus:outline-none focus:border-blue-500 focus:ring-2 focus:ring-blue-500/20"
                required
              />
            </div>

            <div>
              <label className="block text-sm font-medium text-gray-700 mb-1">
                City <span className="text-red-500">*</span>
              </label>
              <select
                name="customerCity"
                value={formData.customerCity}
                onChange={handleChange}
                className="w-full px-4 py-2.5 bg-gray-50 border border-gray-200 rounded-xl focus:outline-none focus:border-blue-500 focus:ring-2 focus:ring-blue-500/20"
                required
              >
                <option value="">Select City</option>
                <option value="Islamabad">Islamabad</option>
                <option value="Rawalpindi">Rawalpindi</option>
              </select>
            </div>

            <div>
              <label className="block text-sm font-medium text-gray-700 mb-1">
                Alternate Phone
              </label>
              <input
                type="tel"
                name="alternateCustomerPhone"
                value={formData.alternateCustomerPhone}
                onChange={handleChange}
                className="w-full px-4 py-2.5 bg-gray-50 border border-gray-200 rounded-xl focus:outline-none focus:border-blue-500 focus:ring-2 focus:ring-blue-500/20"
              />
            </div>

            <div className="md:col-span-2">
              <label className="block text-sm font-medium text-gray-700 mb-1">
                Delivery Address <span className="text-red-500">*</span>
              </label>
              <textarea
                name="deliveryAddress"
                value={formData.deliveryAddress}
                onChange={handleChange}
                rows={2}
                className="w-full px-4 py-2.5 bg-gray-50 border border-gray-200 rounded-xl focus:outline-none focus:border-blue-500 focus:ring-2 focus:ring-blue-500/20 resize-none"
                required
              />
            </div>

            <div>
              <label className="block text-sm font-medium text-gray-700 mb-1">
                Delivery Area
              </label>
              <input
                type="text"
                name="deliveryArea"
                value={formData.deliveryArea}
                onChange={handleChange}
                className="w-full px-4 py-2.5 bg-gray-50 border border-gray-200 rounded-xl focus:outline-none focus:border-blue-500 focus:ring-2 focus:ring-blue-500/20"
              />
            </div>
          </div>
        </div>

        {/* Supplier Information */}
        <div className="bg-white rounded-2xl border border-gray-200 p-6">
          <div className="flex items-center gap-3 mb-4 pb-4 border-b border-gray-100">
            <div className="w-10 h-10 bg-purple-50 rounded-xl flex items-center justify-center">
              <svg className="w-5 h-5 text-purple-500" fill="none" viewBox="0 0 24 24" stroke="currentColor" strokeWidth={2}>
                <path strokeLinecap="round" strokeLinejoin="round" d="M19 21V5a2 2 0 00-2-2H7a2 2 0 00-2 2v16m14 0h2m-2 0h-5m-9 0H3m2 0h5M9 7h1m-1 4h1m4-4h1m-1 4h1m-5 10v-5a1 1 0 011-1h2a1 1 0 011 1v5m-4 0h4" />
              </svg>
            </div>
            <h2 className="text-lg font-semibold text-gray-900">Supplier Information</h2>
          </div>

          <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
            <div>
              <label className="block text-sm font-medium text-gray-700 mb-1">
                Supplier Name <span className="text-red-500">*</span>
              </label>
              <input
                type="text"
                name="supplierName"
                value={formData.supplierName}
                onChange={handleChange}
                className="w-full px-4 py-2.5 bg-gray-50 border border-gray-200 rounded-xl focus:outline-none focus:border-blue-500 focus:ring-2 focus:ring-blue-500/20"
                required
              />
            </div>

            <div>
              <label className="block text-sm font-medium text-gray-700 mb-1">
                Supplier Phone <span className="text-red-500">*</span>
              </label>
              <input
                type="tel"
                name="supplierPhone"
                value={formData.supplierPhone}
                onChange={handleChange}
                className="w-full px-4 py-2.5 bg-gray-50 border border-gray-200 rounded-xl focus:outline-none focus:border-blue-500 focus:ring-2 focus:ring-blue-500/20"
                required
              />
            </div>

            <div>
              <label className="block text-sm font-medium text-gray-700 mb-1">
                Supplier City <span className="text-red-500">*</span>
              </label>
              <select
                name="supplierCity"
                value={formData.supplierCity}
                onChange={handleChange}
                className="w-full px-4 py-2.5 bg-gray-50 border border-gray-200 rounded-xl focus:outline-none focus:border-blue-500 focus:ring-2 focus:ring-blue-500/20"
                required
              >
                <option value="">Select City</option>
                <option value="Faisalabad">Faisalabad</option>
              </select>
            </div>

            <div>
              <label className="block text-sm font-medium text-gray-700 mb-1">
                Business Name
              </label>
              <input
                type="text"
                name="senderBusinessName"
                value={formData.senderBusinessName}
                onChange={handleChange}
                className="w-full px-4 py-2.5 bg-gray-50 border border-gray-200 rounded-xl focus:outline-none focus:border-blue-500 focus:ring-2 focus:ring-blue-500/20"
              />
            </div>

            <div className="md:col-span-2">
              <label className="block text-sm font-medium text-gray-700 mb-1">
                Supplier Address <span className="text-red-500">*</span>
              </label>
              <textarea
                name="supplierAddress"
                value={formData.supplierAddress}
                onChange={handleChange}
                rows={2}
                className="w-full px-4 py-2.5 bg-gray-50 border border-gray-200 rounded-xl focus:outline-none focus:border-blue-500 focus:ring-2 focus:ring-blue-500/20 resize-none"
                required
              />
            </div>
          </div>
        </div>

        {/* Product Details */}
        <div className="bg-white rounded-2xl border border-gray-200 p-6">
          <div className="flex items-center gap-3 mb-4 pb-4 border-b border-gray-100">
            <div className="w-10 h-10 bg-green-50 rounded-xl flex items-center justify-center">
              <svg className="w-5 h-5 text-green-500" fill="none" viewBox="0 0 24 24" stroke="currentColor" strokeWidth={2}>
                <path strokeLinecap="round" strokeLinejoin="round" d="M20 7l-8-4-8 4m16 0l-8 4m8-4v10l-8 4m0-10L4 7m8 4v10M4 7v10l8 4" />
              </svg>
            </div>
            <h2 className="text-lg font-semibold text-gray-900">Product Details</h2>
          </div>

          <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
            <div>
              <label className="block text-sm font-medium text-gray-700 mb-1">
                Order Reference #
              </label>
              <input
                type="text"
                name="orderRefNumber"
                value={formData.orderRefNumber}
                onChange={handleChange}
                className="w-full px-4 py-2.5 bg-gray-50 border border-gray-200 rounded-xl focus:outline-none focus:border-blue-500 focus:ring-2 focus:ring-blue-500/20"
              />
            </div>

            <div>
              <label className="block text-sm font-medium text-gray-700 mb-1">
                Product Name
              </label>
              <input
                type="text"
                name="productName"
                value={formData.productName}
                onChange={handleChange}
                className="w-full px-4 py-2.5 bg-gray-50 border border-gray-200 rounded-xl focus:outline-none focus:border-blue-500 focus:ring-2 focus:ring-blue-500/20"
              />
            </div>

            <div>
              <label className="block text-sm font-medium text-gray-700 mb-1">
                Total Amount (PKR) <span className="text-red-500">*</span>
              </label>
              <input
                type="number"
                name="totalCollectionAmount"
                value={formData.totalCollectionAmount}
                onChange={handleChange}
                className="w-full px-4 py-2.5 bg-gray-50 border border-gray-200 rounded-xl focus:outline-none focus:border-blue-500 focus:ring-2 focus:ring-blue-500/20"
                required
              />
            </div>

            <div>
              <label className="block text-sm font-medium text-gray-700 mb-1">
                Parcel Weight (kg) <span className="text-red-500">*</span>
              </label>
              <input
                type="number"
                step="0.01"
                name="parcelWeight"
                value={formData.parcelWeight}
                onChange={handleChange}
                className="w-full px-4 py-2.5 bg-gray-50 border border-gray-200 rounded-xl focus:outline-none focus:border-blue-500 focus:ring-2 focus:ring-blue-500/20"
                required
              />
            </div>

            <div>
              <label className="block text-sm font-medium text-gray-700 mb-1">
                Items Quantity
              </label>
              <input
                type="number"
                name="itemsQuantity"
                value={formData.itemsQuantity}
                onChange={handleChange}
                min="1"
                className="w-full px-4 py-2.5 bg-gray-50 border border-gray-200 rounded-xl focus:outline-none focus:border-blue-500 focus:ring-2 focus:ring-blue-500/20"
              />
            </div>

            <div>
              <label className="block text-sm font-medium text-gray-700 mb-1">
                SKU
              </label>
              <input
                type="text"
                name="sku"
                value={formData.sku}
                onChange={handleChange}
                className="w-full px-4 py-2.5 bg-gray-50 border border-gray-200 rounded-xl focus:outline-none focus:border-blue-500 focus:ring-2 focus:ring-blue-500/20"
              />
            </div>

            <div className="md:col-span-2">
              <label className="block text-sm font-medium text-gray-700 mb-1">
                Transaction Notes
              </label>
              <textarea
                name="transactionNotes"
                value={formData.transactionNotes}
                onChange={handleChange}
                rows={2}
                className="w-full px-4 py-2.5 bg-gray-50 border border-gray-200 rounded-xl focus:outline-none focus:border-blue-500 focus:ring-2 focus:ring-blue-500/20 resize-none"
                placeholder="Any special instructions..."
              />
            </div>

            <div className="flex gap-6">
              <label className="flex items-center gap-2 cursor-pointer">
                <input
                  type="checkbox"
                  name="prepaid"
                  checked={formData.prepaid}
                  onChange={handleChange}
                  className="w-4 h-4 rounded border-gray-300 text-blue-500 focus:ring-blue-500"
                />
                <span className="text-sm text-gray-700">Prepaid</span>
              </label>

              <label className="flex items-center gap-2 cursor-pointer">
                <input
                  type="checkbox"
                  name="inventoryFlag"
                  checked={formData.inventoryFlag}
                  onChange={handleChange}
                  className="w-4 h-4 rounded border-gray-300 text-blue-500 focus:ring-blue-500"
                />
                <span className="text-sm text-gray-700">Inventory Item</span>
              </label>
            </div>
          </div>
        </div>

        {/* Submit Button */}
        <div className="flex justify-end gap-3">
          <button
            type="button"
            onClick={() => setFormData({
              customerName: '', customerPhone: '', customerCity: '', deliveryAddress: '',
              supplierName: '', supplierPhone: '', supplierCity: '', supplierAddress: '',
              totalCollectionAmount: '', parcelWeight: '', orderRefNumber: '',
              alternateCustomerPhone: '', deliveryArea: '', senderBusinessName: '',
              productName: '', itemsQuantity: 1, sku: '', productCode: '',
              transactionNotes: '', prepaid: false, inventoryFlag: true,
            })}
            className="px-6 py-3 bg-gray-100 text-gray-700 font-medium rounded-xl hover:bg-gray-200 transition-all"
          >
            Clear Form
          </button>
          <button
            type="submit"
            disabled={isLoading}
            className="px-6 py-3 bg-blue-500 text-white font-semibold rounded-xl
                       hover:bg-blue-600 transition-all disabled:bg-gray-400
                       flex items-center gap-2"
          >
            {isLoading ? (
              <>
                <div className="w-5 h-5 border-2 border-white/30 border-t-white rounded-full animate-spin"></div>
                Booking...
              </>
            ) : (
              <>
                <svg className="w-5 h-5" fill="none" viewBox="0 0 24 24" stroke="currentColor" strokeWidth={2}>
                  <path strokeLinecap="round" strokeLinejoin="round" d="M5 13l4 4L19 7" />
                </svg>
                Book Parcel
              </>
            )}
          </button>
        </div>
      </form>
    </div>
  );
}