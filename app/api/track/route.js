import { NextResponse } from 'next/server';
import { getPartnerFromToken } from '@/lib/serverAuth';

export async function GET(request) {
  try {
    const { apiKey } = await getPartnerFromToken(request.headers.get('Authorization'));

    const { searchParams } = new URL(request.url);
    const trackingId = searchParams.get('id');

    if (!trackingId) {
      return NextResponse.json({ error: 'Tracking ID is required' }, { status: 400 });
    }

    const API_URL = `${process.env.API_BASE_URL}/tracking/history/${trackingId}`;

    const response = await fetch(API_URL, {
      method: 'GET',
      headers: { 'x-api-key': apiKey },
    });

    const data = await response.json();
    return NextResponse.json(data, { status: response.status });
  } catch (error) {
    const isAuth = ['token', 'pending', 'Partner', 'partner', 'API key'].some(w => error.message.includes(w));
    return NextResponse.json({ error: error.message }, { status: isAuth ? 401 : 500 });
  }
}
