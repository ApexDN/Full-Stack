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
