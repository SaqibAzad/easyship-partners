import { NextResponse } from 'next/server';
import { getPartnerFromToken } from '@/lib/serverAuth';

// Streams a call recording. The API only serves recordings of the partner's own parcels.
export async function GET(request) {
  try {
    const { apiKey } = await getPartnerFromToken(request.headers.get('Authorization'));
    const ref = new URL(request.url).searchParams.get('ref')?.trim();
    if (!ref || !/^[0-9a-f-]{36}$/i.test(ref)) {
      return NextResponse.json({ error: 'Recording id is required' }, { status: 400 });
    }

    const res = await fetch(`${process.env.API_BASE_URL}/client/recordings/${ref}`, {
      headers: { 'x-api-key': apiKey },
      cache: 'no-store',
    });
    if (!res.ok) {
      const data = await res.json().catch(() => ({}));
      return NextResponse.json({ error: data.detail || 'Recording not available' }, { status: res.status });
    }
    return new Response(res.body, {
      status: 200,
      headers: {
        'Content-Type': res.headers.get('content-type') || 'audio/mp4',
        'Cache-Control': 'private, no-store',
      },
    });
  } catch (error) {
    const isAuth = ['token', 'pending', 'Partner', 'partner', 'API key'].some((w) => error.message.includes(w));
    return NextResponse.json({ error: error.message }, { status: isAuth ? 401 : 500 });
  }
}
