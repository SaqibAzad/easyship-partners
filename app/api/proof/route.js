import { NextResponse } from 'next/server';
import { getPartnerFromToken } from '@/lib/serverAuth';

// Proof of delivery attempts for one of the partner's own parcels:
// status changes with the rider's location, and calls with recordings.
export async function GET(request) {
  try {
    const { apiKey } = await getPartnerFromToken(request.headers.get('Authorization'));
    const id = new URL(request.url).searchParams.get('id')?.trim();
    if (!id) return NextResponse.json({ error: 'Tracking ID is required' }, { status: 400 });

    const res = await fetch(`${process.env.API_BASE_URL}/client/parcels/${encodeURIComponent(id)}/proof`, {
      headers: { 'x-api-key': apiKey },
      cache: 'no-store',
    });
    const data = await res.json().catch(() => ({}));
    return NextResponse.json(data, { status: res.status });
  } catch (error) {
    const isAuth = ['token', 'pending', 'Partner', 'partner', 'API key'].some((w) => error.message.includes(w));
    return NextResponse.json({ error: error.message }, { status: isAuth ? 401 : 500 });
  }
}
