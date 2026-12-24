import { NextResponse } from 'next/server';

export async function POST(request) {
  try {
    const { token, name, email } = await request.json();

    if (!token || !name || !email) {
      return NextResponse.json({ error: 'Missing required fields' }, { status: 400 });
    }

    const registerRes = await fetch(`${process.env.API_BASE_URL}/partner/register`, {
      method: 'POST',
      headers: {
        'Content-Type': 'application/json',
        'x-firebase-token': token,
      },
      body: JSON.stringify({ name, email }),
    });

    if (!registerRes.ok) {
      const err = await registerRes.json().catch(() => ({}));
      const msg = err.detail || JSON.stringify(err) || `Backend ${registerRes.status}`;
      console.error('partner/register failed:', registerRes.status, msg);
      return NextResponse.json({ error: msg }, { status: registerRes.status === 401 ? 401 : 500 });
    }

    return NextResponse.json({ success: true });

  } catch (error) {
    console.error('create-partner error:', error);
    return NextResponse.json({ error: error.message }, { status: 500 });
  }
}
