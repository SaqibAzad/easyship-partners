// Calls /api/client/... with the signed-in partner's token. Throws with the
// API's message on failure.
export async function clientApi(getToken, path, { method = 'GET', body } = {}) {
  const token = await getToken();
  const res = await fetch(`/api/client/${path}`, {
    method,
    headers: { Authorization: `Bearer ${token}`, ...(body ? { 'Content-Type': 'application/json' } : {}) },
    body: body ? JSON.stringify(body) : undefined,
  });
  const data = await res.json().catch(() => ({}));
  if (!res.ok) {
    const d = data.detail;
    throw new Error((typeof d === 'string' ? d : d?.[0]?.msg) || data.error || `Error ${res.status}`);
  }
  return data;
}

export function rupees(n) {
  return `Rs ${Math.round(Number(n) || 0).toLocaleString('en-PK')}`;
}

export function formatWhen(value) {
  if (!value) return '';
  try {
    return new Date(value).toLocaleString('en-PK', { day: 'numeric', month: 'short', hour: '2-digit', minute: '2-digit' });
  } catch {
    return value;
  }
}
