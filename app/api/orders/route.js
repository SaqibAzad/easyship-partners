import { NextResponse } from 'next/server';
import { getPartnerFromToken } from '@/lib/serverAuth';

export async function GET(request) {
  try {
    const { apiKey } = await getPartnerFromToken(request.headers.get('Authorization'));

    const { searchParams } = new URL(request.url);
    const page = searchParams.get('page') || '1';
    const pageSize = searchParams.get('page_size') || '20';

    const API_URL = `${process.env.API_BASE_URL}/orders?page=${page}&page_size=${pageSize}`;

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
