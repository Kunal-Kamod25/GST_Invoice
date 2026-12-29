const API_BASE = (import.meta.env.VITE_API_URL || '').replace(/\/+$/, '');

export async function api(path, body, method) {
  const httpMethod = method || (body ? 'POST' : 'GET');
  const options =
    httpMethod === 'GET'
      ? undefined
      : {
          method: httpMethod,
          ...(body
            ? {
                headers: { 'Content-Type': 'application/json' },
                body: JSON.stringify(body),
              }
            : {}),
        };
  const res = await fetch(`${API_BASE}/api/invoices${path}`, options);
  const data = await res.json().catch(() => ({}));
  if (!res.ok) throw new Error(data.error || 'Cannot reach the server. Is it running?');
  return data;
}

// Server sends paise; this is only for displaying formatted rupees.
export const rupees = (paise) =>
  '₹' + (paise / 100).toLocaleString('en-IN', { minimumFractionDigits: 2 });
