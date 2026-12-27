import { NextResponse } from 'next/server';

// Passes EasyShip staff calls (Accounts on the portal) to the API with the
// staff member's own login token. The API checks who they are and what they
// may do; only the paths the staff pages use are let through.
const ALLOWED = [
  ['GET', /^rider\/me$/],
  ['GET', /^accounts\/overview$/],
  ['GET', /^accounts\/deposits$/],
  ['GET', /^accounts\/deposits\/\d+$/],
  ['POST', /^accounts\/deposits\/\d+\/(approve|reject)$/],
  ['GET', /^accounts\/payouts$/],
  ['GET', /^accounts\/payouts\/(billing|\d+)$/],
  ['POST', /^accounts\/payouts\/\d+\/paid$/],
  ['PUT', /^accounts\/payouts\/billing\/\d+$/],
  ['GET', /^admin\/staff$/],
  ['GET', /^admin\/deposits\/summary$/],
  ['POST', /^admin\/deposits$/],
  ['POST', /^admin\/deposits\/\d+\/cancel$/],
  ['GET', /^admin\/cod\/riders$/],
  ['GET', /^admin\/cod\/handovers$/],
  ['POST', /^admin\/cod\/scan$/],
  ['POST', /^admin\/cod\/handovers\/\d+\/(receive|reject)$/],
  ['GET', /^admin\/warehouses$/],
  ['GET', /^admin\/advice$/],
  ['POST', /^admin\/advice\/\d+\/seen$/],
  ['POST', /^admin\/staff$/],
  ['POST', /^admin\/staff\/[^/]+\/(approve|reject)$/],
  ['PATCH', /^admin\/staff\/[^/]+$/],
];

async function forward(request, { params }) {
  const path = (params.path || []).map(encodeURIComponent).join('/');
  const method = request.method;
  if (!ALLOWED.some(([m, re]) => m === method && re.test(path))) {
    return NextResponse.json({ error: 'Not available' }, { status: 404 });
  }
  const token = request.headers.get('x-staff-token');
  if (!token) return NextResponse.json({ error: 'Sign in first' }, { status: 401 });

  const search = new URL(request.url).search;
  const init = { method, headers: { 'x-firebase-token': token }, cache: 'no-store' };
  if (method !== 'GET') {
    init.headers['Content-Type'] = 'application/json';
    init.body = await request.text();
  }
  try {
    const res = await fetch(`${process.env.API_BASE_URL}/${path}${search}`, init);
    const data = await res.json().catch(() => ({}));
    return NextResponse.json(data, { status: res.status });
  } catch (e) {
    return NextResponse.json({ error: 'Could not reach EasyShip' }, { status: 502 });
  }
}

export const GET = forward;
export const POST = forward;
export const PATCH = forward;
export const PUT = forward;
