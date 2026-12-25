import React, { useEffect, useState } from 'react';
import { fetchMyEvents, getToken } from '../auth.js';

function eventLabel(ev) {
  const name = ev.title || ev.name || 'Untitled event';
  const date = ev.date ? new Date(ev.date).toLocaleDateString() : '';
  return date ? `${name} — ${date}` : name;
}

/**
 * Event selector: dropdown of the logged-in user's events + manual ID fallback.
 * Calls onSelect(eventId) when a selection is made / loaded.
 */
export default function EventPicker({ value, onChange, onSelect, submitLabel = 'Load', className = '', inputClassName = 'input', buttonClassName = 'btn' }) {
  const [events, setEvents] = useState([]);
  const [loadingEvents, setLoadingEvents] = useState(false);

  useEffect(() => {
    if (!getToken()) return undefined;
    let cancelled = false;
    setLoadingEvents(true);
    fetchMyEvents()
      .then((list) => {
        if (cancelled) return;
        setEvents(list);
        if (!value && list.length > 0) {
          const firstId = String(list[0]._id || '');
          onChange(firstId);
          if (onSelect) onSelect(firstId);
        }
      })
      .finally(() => { if (!cancelled) setLoadingEvents(false); });
    return () => { cancelled = true; };
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, []);

  function pick(id) {
    onChange(id);
    if (onSelect) onSelect(id);
  }

  return (
    <form
      className={`inline-form ${className}`.trim()}
      onSubmit={(e) => { e.preventDefault(); if (onSelect) onSelect(value); }}
    >
      {events.length > 0 ? (
        <select
          className={`${inputClassName} grow`}
          value={value}
          onChange={(e) => pick(e.target.value)}
          aria-label="Choose event"
        >
          <option value="">Choose an event…</option>
          {events.map((ev) => (
            <option key={ev._id} value={ev._id}>{eventLabel(ev)}</option>
          ))}
        </select>
      ) : (
        <input
          className={`${inputClassName} grow`}
          value={value}
          onChange={(e) => onChange(e.target.value)}
          placeholder={loadingEvents ? 'Loading your events…' : 'Event ID (or login to pick from your events)'}
          aria-label="Event ID"
        />
      )}
      <button className={buttonClassName} type="submit">{submitLabel}</button>
    </form>
  );
}
