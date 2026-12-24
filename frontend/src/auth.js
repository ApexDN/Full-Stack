export const API_URL = import.meta.env.VITE_API_URL || 'http://localhost:5000/api';

export function getToken() {
  return localStorage.getItem('token') || '';
}

export function getUser() {
  try {
    return JSON.parse(localStorage.getItem('user') || 'null');
  } catch {
    return null;
  }
}

export function authHeaders(extra = {}) {
  const token = getToken();
  return token ? { ...extra, Authorization: `Bearer ${token}` } : extra;
}

/** Fetch the current user's events (organizer/admin). Returns [] when not logged in. */
export async function fetchMyEvents() {
  if (!getToken()) return [];
  const res = await fetch(`${API_URL}/events`, { headers: authHeaders() });
  const body = await res.json().catch(() => ({}));
  if (!res.ok || body.success === false) return [];
  return Array.isArray(body.data) ? body.data : [];
}
