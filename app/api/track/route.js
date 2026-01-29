// ============================================
// API ROUTE: /api/track
// ============================================
// Proxies GET requests to track parcels
// Usage: /api/track?id=RWP26010000765
// ============================================

import { NextResponse } from 'next/server';

export async function GET(request) {
  try {
    // Get tracking ID from query params
    const { searchParams } = new URL(request.url);
    const trackingId = searchParams.get('id');

    if (!trackingId) {
      return NextResponse.json(
        { error: 'Tracking ID is required' },
        { status: 400 }
      );
    }

    // Build external API URL
    const API_URL = `${process.env.API_BASE_URL}/tracking/history/${trackingId}`;
    const API_KEY = process.env.API_KEY;

    console.log('Tracking parcel:', trackingId);

    // Forward request to external API
    const response = await fetch(API_URL, {
      method: 'GET',
      headers: {
        'x-api-key': API_KEY,
      },
    });

    const data = await response.json();

    console.log('Tracking response:', response.status);

    return NextResponse.json(data, { status: response.status });

  } catch (error) {
    console.error('Tracking API error:', error);
    return NextResponse.json(
      { error: 'Failed to track parcel', details: error.message },
      { status: 500 }
    );
  }
}
