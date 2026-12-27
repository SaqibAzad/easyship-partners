import { NextResponse } from 'next/server';
import { getPartnerFromToken } from '@/lib/serverAuth';

// Client portal data from the EasyShip API, for the signed-in partner only.
// The partner's API key never reaches the browser. Only these paths pass.
const ALLOWED = {
  GET: [/^dashboard$/, /^attempts$/, /^attempts\/summary$/, /^orders$/, /^orders\/filters$/, /^orders\/export$/, /^requests$/, /^parcels\/[A-Za-z0-9_-]{4,40}\/details$/,
    /^payments\/(summary|invoices|ready|on-the-way|bank)$/, /^payments\/invoices\/\d+$/],
  POST: [/^parcels\/[A-Za-z0-9_-]{4,40}\/instruction$/, /^customer-scores$/, /^payments\/early$/],
  PUT: [/^payments\/bank$/],
};

async function forward(request, { params }, method) {
  const path = (params.path || []).join('/');
  if (!(ALLOWED[method] || []).some((re) => re.test(path))) {
    return NextResponse.json({ error: 'Not found' }, { status: 404 });
  }
  let apiKey;
  try {
    ({ apiKey } = await getPartnerFromToken(request.headers.get('Authorization')));
  } catch (error) {
    return NextResponse.json({ error: error.message }, { status: 401 });
  }
  const query = method === 'GET' ? new URL(request.url).search : '';
  try {
    const res = await fetch(`${process.env.API_BASE_URL}/client/${path}${query}`, {
      method,
      headers: { 'x-api-key': apiKey, 'Content-Type': 'application/json' },
      body: method === 'GET' ? undefined : await request.text(),
      cache: 'no-store',
    });
    const data = await res.json().catch(() => ({}));
    return NextResponse.json(data, { status: res.status });
  } catch (error) {
    return NextResponse.json({ error: 'EasyShip is not reachable, try again' }, { status: 502 });
  }
}

export const GET = (req, ctx) => forward(req, ctx, 'GET');
export const POST = (req, ctx) => forward(req, ctx, 'POST');
export const PUT = (req, ctx) => forward(req, ctx, 'PUT');
