// ============================================
// API ROUTE: /api/orders
// ============================================
// Proxies GET requests to fetch orders list
// Supports pagination via query params: ?page=1&page_size=20
// ============================================

import { NextResponse } from 'next/server';

export async function GET(request) {
  try {
    // Get query parameters from URL
    const { searchParams } = new URL(request.url);
    const page = searchParams.get('page') || '1';
    const pageSize = searchParams.get('page_size') || '20';

    // Build external API URL
    const API_URL = `${process.env.API_BASE_URL}/orders?page=${page}&page_size=${pageSize}`;
    const API_KEY = process.env.API_KEY;

    console.log('Fetching orders:', API_URL);

    // Forward request to external API
    const response = await fetch(API_URL, {
      method: 'GET',
      headers: {
        'x-api-key': API_KEY,
      },
    });

    const data = await response.json();

    console.log('Orders response:', response.status, `${data.data?.length || 0} items`);

    return NextResponse.json(data, { status: response.status });

  } catch (error) {
    console.error('Orders API error:', error);
    return NextResponse.json(
      { error: 'Failed to fetch orders', details: error.message },
      { status: 500 }
    );
  }
}
