// Chamika — small helper for calling the Performer API
export const API_URL = import.meta.env.VITE_API_URL || 'http://localhost:5000/api';
export const SOCKET_URL = import.meta.env.VITE_SOCKET_URL || API_URL.replace(/\/api\/?$/, '');

async function request(path, { method = 'GET', body } = {}) {
  const token = localStorage.getItem('token');
  const res = await fetch(`${API_URL}${path}`, {
    method,
    headers: {
      'Content-Type': 'application/json',
      ...(token ? { Authorization: `Bearer ${token}` } : {})
    },
    body: body ? JSON.stringify(body) : undefined
  });
  const json = await res.json().catch(() => ({}));
  if (!res.ok || json.success === false) {
    const detail = Array.isArray(json.errors) ? `: ${json.errors.join(', ')}` : '';
    throw new Error((json.message || `Request failed (${res.status})`) + detail);
  }
  return json.data;
}

export const CATEGORIES = ['singer', 'band', 'dj', 'dancer', 'magician', 'mc', 'comedian', 'instrumentalist', 'other'];

export const performerApi = {
  list: (params = {}) => {
    const qs = new URLSearchParams(Object.entries(params).filter(([, v]) => v !== '' && v != null));
    return request(`/performers${qs.toString() ? `?${qs}` : ''}`);
  },
  get: (id) => request(`/performers/${id}`),
  create: (data) => request('/performers', { method: 'POST', body: data }),
  update: (id, data) => request(`/performers/${id}`, { method: 'PUT', body: data }),
  remove: (id) => request(`/performers/${id}`, { method: 'DELETE' }),
  setAvailability: (id, dates, status) =>
    request(`/performers/${id}/availability`, { method: 'PUT', body: { dates, status } }),
  bookings: (eventId, status = '') =>
    request(`/events/${eventId}/bookings${status ? `?status=${status}` : ''}`),
  createBooking: (eventId, data) => request(`/events/${eventId}/bookings`, { method: 'POST', body: data }),
  updateBooking: (eventId, id, data) => request(`/events/${eventId}/bookings/${id}`, { method: 'PUT', body: data }),
  confirmBooking: (eventId, id) => request(`/events/${eventId}/bookings/${id}/confirm`, { method: 'PATCH' }),
  cancelBooking: (eventId, id, reason = '') =>
    request(`/events/${eventId}/bookings/${id}/cancel`, { method: 'PATCH', body: { reason } }),
  deleteBooking: (eventId, id) => request(`/events/${eventId}/bookings/${id}`, { method: 'DELETE' }),
  suggestions: (eventId, params = {}) => {
    const qs = new URLSearchParams(Object.entries(params).filter(([, v]) => v !== '' && v != null));
    return request(`/events/${eventId}/performer-suggestions${qs.toString() ? `?${qs}` : ''}`);
  }
};

export const styles = {
  page: { fontFamily: 'system-ui', maxWidth: 1040, margin: '0 auto', padding: 24, color: '#0f172a' },
  card: { border: '1px solid #e2e8f0', borderRadius: 12, padding: 16, background: '#fff' },
  input: { padding: '9px 11px', border: '1px solid #cbd5e1', borderRadius: 8, fontSize: 14, minWidth: 0 },
  button: { padding: '9px 14px', border: 0, borderRadius: 8, background: '#0f766e', color: '#fff', cursor: 'pointer', fontSize: 14 },
  secondary: { padding: '9px 14px', border: '1px solid #cbd5e1', borderRadius: 8, background: '#fff', cursor: 'pointer', fontSize: 14 },
  danger: { padding: '9px 14px', border: '1px solid #fecaca', borderRadius: 8, background: '#fff', color: '#b91c1c', cursor: 'pointer', fontSize: 14 },
  muted: { color: '#64748b' },
  error: { color: '#b91c1c', background: '#fef2f2', padding: 10, borderRadius: 8 },
  badge: { display: 'inline-block', padding: '2px 8px', borderRadius: 999, background: '#ecfeff', border: '1px solid #a5f3fc', fontSize: 12 }
};
