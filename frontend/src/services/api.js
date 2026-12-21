const API_URL = import.meta.env.VITE_API_URL || 'http://localhost:4001';
const GATEWAY_URL = import.meta.env.VITE_GATEWAY_URL || 'http://localhost:4000';

export function getToken() {
  return localStorage.getItem('fg_token');
}

export async function api(path, options = {}) {
  const token = getToken();
  const response = await fetch(`${API_URL}${path}`, {
    ...options,
    headers: {
      'Content-Type': 'application/json',
      ...(token ? { Authorization: `Bearer ${token}` } : {}),
      ...(options.headers || {}),
    },
  });
  const body = await response.json().catch(() => ({}));
  if (!response.ok) {
    throw new Error(body?.error?.message || `Request failed (${response.status})`);
  }
  return body.data;
}

export async function gatewayStatus() {
  const response = await fetch(`${GATEWAY_URL}/gateway/status`);
  if (!response.ok) throw new Error('Gateway unreachable');
  return response.json();
}

export { API_URL, GATEWAY_URL };
