export async function getPartnerFromToken(authHeader) {
  const token = authHeader?.replace('Bearer ', '').trim();
  if (!token) throw new Error('No token provided');

  const res = await fetch(`${process.env.API_BASE_URL}/partner/me`, {
    headers: { 'x-firebase-token': token },
  });

  if (res.status === 401) throw new Error('Invalid or expired token');
  if (res.status === 404) throw new Error('Partner not found');
  if (!res.ok) throw new Error('Failed to get partner data');

  const data = await res.json();
  return { apiKey: data.api_key, name: data.name };
}
