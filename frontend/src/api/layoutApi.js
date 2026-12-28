import { API_URL, authHeaders } from '../auth.js';

async function request(path, options = {}) {
  const res = await fetch(`${API_URL}${path}`, {
    ...options,
    headers: authHeaders({ 'Content-Type': 'application/json', ...(options.headers || {}) }),
  });
  const body = await res.json().catch(() => ({}));
  if (!res.ok || body.success === false) {
    const error = new Error(body.message || 'Request failed');
    error.status = res.status;
    error.errors = body.errors || null;
    error.body = body;
    throw error;
  }
  return body;
}

export async function getEvent(eventId) {
  return request(`/events/${eventId}`);
}

export async function getCurrentEventLayout(eventId) {
  return request(`/events/${eventId}/layout/current`);
}

export async function createEventLayout(eventId, data) {
  return request(`/events/${eventId}/layout`, {
    method: 'POST',
    body: JSON.stringify(data),
  });
}

export async function updateEventLayout(eventId, layoutId, data) {
  return request(`/events/${eventId}/layout/${layoutId}`, {
    method: 'PUT',
    body: JSON.stringify(data),
  });
}

export async function getHallLayout(hotelId, hallId) {
  return request(`/hotels/${hotelId}/halls/${hallId}/layout`);
}

export async function saveHallLayout(hotelId, hallId, data) {
  return request(`/hotels/${hotelId}/halls/${hallId}/layout`, {
    method: 'PUT',
    body: JSON.stringify(data),
  });
}

export async function sendEventLayout(eventId, layoutId) {
  return request(`/events/${eventId}/layout/send`, {
    method: 'POST',
    body: JSON.stringify(layoutId ? { layoutId } : {}),
  });
}

export async function createHandoffRequest(eventId, note = '') {
  return request(`/events/${eventId}/handoff-requests`, {
    method: 'POST',
    body: JSON.stringify({ note }),
  });
}

export async function getEventHandoffRequests(eventId) {
  return request(`/events/${eventId}/handoff-requests`);
}

export async function getHotelHandoffRequests(status = 'pending') {
  const query = status ? `?status=${encodeURIComponent(status)}` : '';
  return request(`/hotel/handoff-requests${query}`);
}

export async function respondToHotelHandoffRequest(requestId, decision) {
  return request(`/hotel/handoff-requests/${requestId}/${decision}`, {
    method: 'PATCH',
  });
}
