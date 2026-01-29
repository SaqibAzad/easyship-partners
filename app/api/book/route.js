// ============================================
// API ROUTE: /api/book
// ============================================
// This is a SERVER-SIDE route that proxies requests to the logistics API
//
// WHY USE API ROUTES?
// 1. No CORS issues - server-to-server requests don't have CORS
// 2. API keys stay secret - never exposed to browser
// 3. Can add validation, logging, rate limiting
//
// HOW IT WORKS:
// Browser → /api/book → External API → Response back to browser
// ============================================

import { NextResponse } from 'next/server';

export async function POST(request) {
  try {
    // Get request body
    const body = await request.json();

    // API configuration from environment variables
    const API_URL = process.env.API_BASE_URL + '/book';
    const API_KEY = process.env.API_KEY;

    console.log('Booking request:', body);

    // Forward request to external API
    const response = await fetch(API_URL, {
      method: 'POST',
      headers: {
        'Content-Type': 'application/json',
        'x-api-key': API_KEY,
      },
      body: JSON.stringify(body),
    });

    // Get response data
    const data = await response.json();

    console.log('Booking response:', response.status, data);

    // Return response to client
    return NextResponse.json(data, { status: response.status });

  } catch (error) {
    console.error('Booking API error:', error);
    return NextResponse.json(
      { error: 'Failed to book parcel', details: error.message },
      { status: 500 }
    );
  }
}
