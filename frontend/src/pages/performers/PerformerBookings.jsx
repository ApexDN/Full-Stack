// Chamika — performer bookings for an event: confirm / cancel / delete, with live updates
import React, { useCallback, useEffect, useState } from 'react';
import { Link, useParams } from 'react-router-dom';
import { io } from 'socket.io-client';
import { performerApi, SOCKET_URL } from '../../api/performerApi.js';
import EventPicker from '../../components/EventPicker.jsx';
import PerformerShell, { primaryBtn, row, successBox } from './PerformerShell.jsx';

const isId = (v) => /^[0-9a-fA-F]{24}$/.test(String(v || '').trim());
const BADGE = { Pending: 'high', Confirmed: 'done', Cancelled: 'todo' };
const FILTERS = ['', 'Pending', 'Confirmed', 'Cancelled'];

export default function PerformerBookings() {
  const { eventId: routeEventId } = useParams();
  const initialId = routeEventId || localStorage.getItem('eventId') || '';
  const [eventId, setEventId] = useState(initialId);
  const [activeId, setActiveId] = useState(isId(initialId) ? initialId : '');
  const [bookings, setBookings] = useState([]);
  const [filter, setFilter] = useState('');
  const [message, setMessage] = useState('');
  const [error, setError] = useState('');
  const [live, setLive] = useState('Connecting…');

  const load = useCallback(async (id) => {
    setError('');
    try {
      setBookings(await performerApi.bookings(id));
    } catch (err) {
      setError(err.message);
      setBookings([]);
    }
  }, []);

  function open(id) {
    const clean = String(id || '').trim();
    if (!isId(clean)) {
      setError('Choose an event (or paste a valid 24-character event ID).');
      return;
    }
    localStorage.setItem('eventId', clean);
    setActiveId(clean);
  }

  useEffect(() => { if (activeId) load(activeId); }, [activeId, load]);

  // Live updates: refresh when any booking for this event changes (e.g. from another browser)
  useEffect(() => {
    const socket = io(SOCKET_URL, { auth: { token: localStorage.getItem('token') || '' } });
    socket.on('connect', () => {
      setLive('Live');
      // Join the server-authorized event room (PR #13) so event-scoped updates arrive
      if (activeId) socket.emit('room:join', { eventId: activeId });
    });
    socket.on('connect_error', () => setLive('Offline'));
    socket.on('booking.updated', (payload) => {
      if (payload.eventId === activeId) load(activeId);
    });
    return () => socket.disconnect();
  }, [activeId, load]);

  async function act(label, fn) {
    setError('');
    setMessage('');
    try {
      await fn();
      setMessage(label);
      await load(activeId);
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

  const count = (s) => bookings.filter((b) => b.status === s).length;
  const confirmedCost = bookings.filter((b) => b.status === 'Confirmed').reduce((sum, b) => sum + (b.fee || 0), 0);
  const shown = filter ? bookings.filter((b) => b.status === filter) : bookings;

  return (
    <PerformerShell
      title="Bookings"
      actions={(
        <>
          <span className="stitch-clock-pill">
            <span className="stitch-dot" style={{ background: live === 'Live' ? '#c5fe32' : '#ffb4ab' }} />
            {live}
          </span>
          {activeId ? <Link className="stitch-btn-secondary-dark" to={`/events/${activeId}/console`}>Live Console</Link> : null}
          {activeId ? (
            <Link className="stitch-btn-primary" style={primaryBtn} to={`/events/${activeId}/performer-suggestions`}>Find Performers</Link>
          ) : null}
        </>
      )}
    >
      <section className="stitch-tasks-head">
        <div>
          <h1 className="stitch-tasks-title">Performer Bookings</h1>
          <p className="stitch-tasks-sub">Confirming a booking marks the performer as booked and adds a cue to the Live Stage Console.</p>
        </div>
        <div className="stitch-pill-row">
          {FILTERS.map((f) => (
            <button key={f || 'all'} type="button" className={`stitch-pill-btn${filter === f ? ' active' : ''}`} onClick={() => setFilter(f)}>
              {f ? `${f} (${count(f)})` : `All (${bookings.length})`}
            </button>
          ))}
        </div>
      </section>

      <EventPicker
        value={eventId}
        onChange={setEventId}
        onSelect={open}
        submitLabel="Open"
        className="stitch-pick"
        inputClassName="stitch-dark-input"
        buttonClassName="stitch-btn-secondary-dark"
      />

      {error ? <p className="stitch-error" role="alert" style={{ margin: 0 }}>{error}</p> : null}
      {message ? <p style={successBox}>{message}</p> : null}

      {activeId ? (
        <section className="stitch-metrics">
          <article className="stitch-metric">
            <span className="stitch-metric-label">Pending</span>
            <span className="stitch-metric-value" style={{ color: '#ffb783' }}>{count('Pending')}</span>
            <span className="stitch-metric-sub">awaiting confirmation</span>
          </article>
          <article className="stitch-metric">
            <span className="stitch-metric-label">Confirmed</span>
            <span className="stitch-metric-value" style={{ color: '#c5fe32' }}>{count('Confirmed')}</span>
            <span className="stitch-metric-sub">on the run sheet</span>
          </article>
          <article className="stitch-metric">
            <span className="stitch-metric-label">Cancelled</span>
            <span className="stitch-metric-value">{count('Cancelled')}</span>
            <span className="stitch-metric-sub">dates released</span>
          </article>
          <article className="stitch-metric">
            <span className="stitch-metric-label">Confirmed Cost</span>
            <span className="stitch-metric-value" style={{ color: '#d3bbff' }}>LKR {confirmedCost.toLocaleString()}</span>
            <span className="stitch-metric-sub">performer fees</span>
          </article>
        </section>
      ) : null}

      {activeId ? (
        <section className="stitch-task-list">
          <div className="stitch-task-list-head">
            <h2 className="stitch-task-list-title">Bookings</h2>
            <span className="stitch-tpl-count">{shown.length} shown</span>
          </div>

          {shown.length === 0 && !error ? (
            <div style={row}>
              <p className="stitch-task-meta" style={{ margin: 0 }}>No bookings yet. Use <strong>Find Performers</strong> to book someone.</p>
            </div>
          ) : null}

          {shown.map((b) => (
            <div key={b._id} style={row}>
              <div className="stitch-task-main">
                <span className="material-symbols-outlined" style={{ color: b.status === 'Confirmed' ? '#c5fe32' : '#ccc3d8' }}>
                  {b.status === 'Confirmed' ? 'event_available' : b.status === 'Cancelled' ? 'event_busy' : 'schedule'}
                </span>
                <div>
                  <p className={`stitch-task-title${b.status === 'Cancelled' ? ' done' : ''}`}>{b.performerName}</p>
                  <p className="stitch-task-meta">
                    {b.date?.slice(0, 10)} at {b.startTime} · {b.durationMin} min · LKR {(b.fee || 0).toLocaleString()}
                  </p>
                  {b.notes ? <p className="stitch-task-meta">{b.notes}</p> : null}
                  {b.status === 'Confirmed' && b.cueId ? <p className="stitch-task-meta" style={{ color: '#c5fe32' }}>✓ On the run sheet</p> : null}
                  {b.status === 'Cancelled' && b.cancelReason ? <p className="stitch-task-meta">Reason: {b.cancelReason}</p> : null}
                </div>
              </div>
              <div className="stitch-task-side">
                <span className={`stitch-task-badge ${BADGE[b.status]}`}>{b.status}</span>
                <div className="stitch-mini-row">
                  {b.status === 'Pending' ? <button className="stitch-pill-btn" type="button" style={{ color: '#c5fe32' }} onClick={() => confirm(b)}>Confirm</button> : null}
                  {b.status !== 'Cancelled' ? <button className="stitch-pill-btn" type="button" onClick={() => cancel(b)}>Cancel</button> : null}
                  {b.status !== 'Confirmed' ? <button className="stitch-pill-btn" type="button" style={{ color: '#ffb4ab' }} onClick={() => remove(b)}>Delete</button> : null}
                </div>
              </div>
            </div>
          ))}
        </section>
      ) : null}
    </PerformerShell>
  );
}
