export const API_URL = import.meta.env.VITE_API_URL || 'http://localhost:5000/api';

export function getToken() {
  return localStorage.getItem('token') || '';
}

function normalizeRole(role) {
  if (role === 'organizer' || role === 'attendee') return 'member';
  return role;
}

export function getUser() {
  try {
    const user = JSON.parse(localStorage.getItem('user') || 'null');
    if (user && user.role) user.role = normalizeRole(user.role);
    return user;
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
