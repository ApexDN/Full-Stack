import * as auth from '../auth.js';

// Reuse the existing team's API configuration
const API_URL = (
  auth.API_URL ||
  import.meta.env.VITE_API_URL ||
  'http://localhost:5000/api'
).replace(/\/+$/, '');

// Shared API request handler
async function request(
  path,
  method = 'GET',
  data,
  authenticated = true
) {
  const headers = {};

  if (data !== undefined) {
    headers['Content-Type'] = 'application/json';
  }

  const response = await fetch(`${API_URL}${path}`, {

    method,

    headers: authenticated
      ? auth.authHeaders(headers)
      : headers,

    ...(data !== undefined
      ? { body: JSON.stringify(data) }
      : {})

  });

  const result = await response.json().catch(() => ({}));

  if (!response.ok || result.success === false) {

    const error = new Error(
      result.message || 'API request failed'
    );

    error.status = response.status;
    error.details = result.errors;

    throw error;
  }

  return result.data;
}

// CREATE — Save a new event draft
export function createEvent(data) {
  return request('/events', 'POST', data);
}

// READ — Get organizer events
export function getEvents() {
  return request('/events');
}

// READ — Get an individual event
export function getEvent(id) {
  return request(
    `/events/${encodeURIComponent(id)}`
  );
}

// UPDATE — Save event changes
export function updateEvent(id, data) {
  return request(
    `/events/${encodeURIComponent(id)}`,
    'PUT',
    data
  );
}

// DELETE — Delete draft event
export function deleteEvent(id) {
  return request(
    `/events/${encodeURIComponent(id)}`,
    'DELETE'
  );
}

// PUBLISH — Publish an event
export function publishEvent(id) {
  return request(
    `/events/${encodeURIComponent(id)}/publish`,
    'PATCH'
  );
}

// CALENDAR — Get events within a date range
export function getCalendarEvents(from, to) {

  const query = new URLSearchParams({
    from,
    to
  });

  return request(
    `/events/calendar?${query.toString()}`
  );
}

// PUBLIC — Get all published events
export function getPublicEvents() {
  return request(
    '/events/public',
    'GET',
    undefined,
    false
  );
}

// PUBLIC — Get published event details
export function getPublicEvent(id) {
  return request(
    `/events/public/${encodeURIComponent(id)}`,
    'GET',
    undefined,
    false
  );
}

// Change event lifecycle status
export function changeEventStatus(id, status) {
  return request(
    `/events/${encodeURIComponent(id)}/status`,
    'PATCH',
    { status }
  );
}

// Admin event moderation
export function moderateEvent(id, moderationStatus) {
  return request(
    `/events/${encodeURIComponent(id)}/moderation`,
    'PATCH',
    { moderationStatus }
  );
}

// HOTEL — Retrieve available venues
export function getHotels() {
  return request('/hotels');
}

// MENU — Retrieve menus for the selected hotel
export function getHotelMenus(hotelId) {
  return request(
    `/hotels/${encodeURIComponent(hotelId)}/menus`
  );
}