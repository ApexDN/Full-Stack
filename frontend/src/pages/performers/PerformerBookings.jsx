// Chamika — performer bookings for an event: confirm / cancel / delete, with live updates
import React, { useCallback, useEffect, useState } from 'react';
import { Link, useParams } from 'react-router-dom';
import { io } from 'socket.io-client';
import { performerApi, SOCKET_URL, styles } from '../../api/performerApi.js';

const STATUS_STYLE = {
  Pending: { background: '#fef9c3', border: '1px solid #fde047' },
  Confirmed: { background: '#dcfce7', border: '1px solid #86efac' },
  Cancelled: { background: '#f1f5f9', border: '1px solid #cbd5e1', color: '#64748b' }
};

export default function PerformerBookings() {
  const { eventId: routeEventId } = useParams();
  const initialId = routeEventId || localStorage.getItem('eventId') || '';
  const [eventId, setEventId] = useState(initialId);
  const [activeId, setActiveId] = useState(/^[0-9a-fA-F]{24}$/.test(initialId) ? initialId : '');
  const [bookings, setBookings] = useState([]);
  const [filter, setFilter] = useState('');
  const [message, setMessage] = useState('');
  const [error, setError] = useState('');
  const [live, setLive] = useState('Connecting…');

  const load = useCallback(async (id, status) => {
    setError('');
    try {
      setBookings(await performerApi.bookings(id, status));
    } catch (err) {
      setError(err.message);
      setBookings([]);
    }
  }, []);

  function open(e) {
    e.preventDefault();
    const id = eventId.trim();
    if (!/^[0-9a-fA-F]{24}$/.test(id)) {
      setError('Enter a valid event ID (24 characters).');
      return;
    }
    localStorage.setItem('eventId', id);
    setActiveId(id);
  }

  useEffect(() => { if (activeId) load(activeId, filter); }, [activeId, filter, load]);

  // Live updates: refresh when any booking for this event changes (e.g. from another browser)
  useEffect(() => {
    const socket = io(SOCKET_URL, { auth: { token: localStorage.getItem('token') || '' } });
    socket.on('connect', () => {
      setLive('Live');
      // Join the server-authorized event room (PR #13) so event-scoped updates arrive
      if (activeId) socket.emit('room:join', { eventId: activeId });
    });
    socket.on('connect_error', () => setLive('Offline — log in to get live updates'));
    socket.on('booking.updated', (payload) => {
      if (payload.eventId === activeId) load(activeId, filter);
    });
    return () => socket.disconnect();
  }, [activeId, filter, load]);

  async function act(label, fn) {
    setError('');
    setMessage('');
    try {
      await fn();
      setMessage(label);
      await load(activeId, filter);
    } catch (err) {
      setError(err.message);
    }
  }

  const confirm = (b) => act(`${b.performerName} confirmed and added to the run sheet.`,
    () => performerApi.confirmBooking(activeId, b._id));

  const cancel = (b) => {
    const reason = window.prompt(`Cancel ${b.performerName}? Optional reason:`, '');
    if (reason === null) return;
    act(`${b.performerName} cancelled.`, () => performerApi.cancelBooking(activeId, b._id, reason));
  };

  const remove = (b) => {
    if (!window.confirm(`Delete this ${b.status.toLowerCase()} booking for ${b.performerName}?`)) return;
    act('Booking deleted.', () => performerApi.deleteBooking(activeId, b._id));
  };

  const total = bookings.filter((b) => b.status === 'Confirmed').reduce((sum, b) => sum + (b.fee || 0), 0);

  return (
    <main style={styles.page}>
      <Link to="/performers" style={styles.muted}>← Back to catalogue</Link>
      <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'baseline', gap: 12, flexWrap: 'wrap' }}>
        <h1 style={{ marginBottom: 4 }}>Performer Bookings</h1>
        <span style={styles.badge}>{live}</span>
      </div>
      <p style={styles.muted}>Confirming a booking marks the performer as booked and adds a cue to the Live Stage Console.</p>

      <form onSubmit={open} style={{ ...styles.card, display: 'flex', gap: 8, flexWrap: 'wrap', margin: '12px 0' }}>
        <input style={{ ...styles.input, flex: '1 1 260px' }} placeholder="Event ID" value={eventId} onChange={(e) => setEventId(e.target.value)} />
        <select style={styles.input} value={filter} onChange={(e) => setFilter(e.target.value)}>
          <option value="">All statuses</option>
          <option>Pending</option>
          <option>Confirmed</option>
          <option>Cancelled</option>
        </select>
        <button style={styles.button} type="submit">Open</button>
        {activeId && (
          <>
            <Link to={`/events/${activeId}/performer-suggestions`} style={{ ...styles.secondary, textDecoration: 'none', color: '#0f172a' }}>+ Find performers</Link>
            <Link to={`/events/${activeId}/console`} style={{ ...styles.secondary, textDecoration: 'none', color: '#0f172a' }}>Live console</Link>
          </>
        )}
      </form>

      {error && <p style={styles.error}>{error}</p>}
      {message && <p style={{ ...styles.error, color: '#166534', background: '#f0fdf4' }}>{message}</p>}

      {activeId && (
        <p style={styles.muted}>
          {bookings.length} booking(s) · Confirmed performer cost: LKR {total.toLocaleString()}
        </p>
      )}
      {activeId && bookings.length === 0 && !error && (
        <p>No bookings yet. Use <strong>Find performers</strong> to book someone.</p>
      )}

      <section style={{ display: 'grid', gap: 10 }}>
        {bookings.map((b) => (
          <article key={b._id} style={{ ...styles.card, display: 'flex', justifyContent: 'space-between', gap: 12, flexWrap: 'wrap', alignItems: 'center' }}>
            <div style={{ display: 'grid', gap: 4 }}>
              <div>
                <strong>{b.performerName}</strong>{' '}
                <span style={{ ...styles.badge, ...STATUS_STYLE[b.status] }}>{b.status}</span>
              </div>
              <span style={styles.muted}>
                {b.date?.slice(0, 10)} at {b.startTime} · {b.durationMin} min · LKR {b.fee?.toLocaleString()}
              </span>
              {b.notes && <span style={{ fontSize: 13 }}>{b.notes}</span>}
              {b.status === 'Confirmed' && b.cueId && <span style={{ fontSize: 12, color: '#0f766e' }}>✓ On the run sheet</span>}
              {b.status === 'Cancelled' && b.cancelReason && <span style={{ fontSize: 12, ...styles.muted }}>Reason: {b.cancelReason}</span>}
            </div>
            <div style={{ display: 'flex', gap: 6 }}>
              {b.status === 'Pending' && <button style={styles.button} onClick={() => confirm(b)}>Confirm</button>}
              {b.status !== 'Cancelled' && <button style={styles.secondary} onClick={() => cancel(b)}>Cancel</button>}
              {b.status !== 'Confirmed' && <button style={styles.danger} onClick={() => remove(b)}>Delete</button>}
            </div>
          </article>
        ))}
      </section>
    </main>
  );
}
