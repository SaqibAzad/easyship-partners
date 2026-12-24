import { NextResponse } from 'next/server';
import { getPartnerFromToken } from '@/lib/serverAuth';

export async function POST(request) {
  try {
    const { apiKey } = await getPartnerFromToken(request.headers.get('Authorization'));
    const body = await request.json();

    const response = await fetch(process.env.API_BASE_URL + '/book', {
      method: 'POST',
      headers: {
        'Content-Type': 'application/json',
        'x-api-key': apiKey,
      },
      body: JSON.stringify(body),
    });

    const data = await response.json();
    return NextResponse.json(data, { status: response.status });
  } catch (error) {
    const isAuth = ['token', 'pending', 'Partner', 'partner', 'API key'].some(w => error.message.includes(w));
    return NextResponse.json({ error: error.message }, { status: isAuth ? 401 : 500 });
  }
}
