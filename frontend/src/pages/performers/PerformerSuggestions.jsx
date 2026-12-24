// Chamika — smart performer suggestions for an event
import React, { useState } from 'react';
import { Link, useParams } from 'react-router-dom';
import { performerApi, CATEGORIES, styles } from '../../api/performerApi.js';

export default function PerformerSuggestions() {
  const { eventId: routeEventId } = useParams();
  const [eventId, setEventId] = useState(routeEventId || localStorage.getItem('eventId') || '');
  const [criteria, setCriteria] = useState({ date: '', budget: '', type: '', guests: '' });
  const [result, setResult] = useState(null);
  const [error, setError] = useState('');
  const [loading, setLoading] = useState(false);
  const [bookingFor, setBookingFor] = useState(null); // performer id with the booking form open
  const [bookForm, setBookForm] = useState({ startTime: '', durationMin: 30, fee: '', notes: '' });
  const [booked, setBooked] = useState('');

  function openBooking(performer) {
    setBooked('');
    setBookingFor(performer._id);
    setBookForm({ startTime: result?.criteria?.time || '', durationMin: 30, fee: performer.feeMin ?? '', notes: '' });
  }

  async function submitBooking(e, performer) {
    e.preventDefault();
    setError('');
    try {
      await performerApi.createBooking(result.eventId, {
        performerId: performer._id,
        date: criteria.date || undefined,
        startTime: bookForm.startTime,
        durationMin: Number(bookForm.durationMin),
        fee: bookForm.fee === '' ? undefined : Number(bookForm.fee),
        notes: bookForm.notes
      });
      setBookingFor(null);
      setBooked(performer.name);
    } catch (err) {
      setError(err.message);
    }
  }

  async function search(e) {
    e.preventDefault();
    const id = eventId.trim();
    if (!/^[0-9a-fA-F]{24}$/.test(id)) {
      setError('Enter a valid event ID (24 characters).');
      return;
    }
    localStorage.setItem('eventId', id);
    setLoading(true);
    setError('');
    try {
      setResult(await performerApi.suggestions(id, criteria));
    } catch (err) {
      setError(err.message);
      setResult(null);
    } finally {
      setLoading(false);
    }
  }

  const input = (key, placeholder, props = {}) => (
    <input
      style={{ ...styles.input, flex: '1 1 140px' }}
      placeholder={placeholder}
      value={criteria[key]}
      onChange={(e) => setCriteria({ ...criteria, [key]: e.target.value })}
      {...props}
    />
  );

  return (
    <main style={styles.page}>
      <Link to="/performers" style={styles.muted}>← Back to catalogue</Link>
      <h1 style={{ marginBottom: 4 }}>Smart Performer Suggestions</h1>
      <p style={styles.muted}>
        Ranked by availability (40), budget (20), type/theme (20), guest fit (10) and no clashes (10).
        Empty fields use the event&apos;s own date, category and guest count.
      </p>

      <form onSubmit={search} style={{ ...styles.card, display: 'flex', gap: 8, flexWrap: 'wrap', margin: '12px 0 20px' }}>
        <input
          style={{ ...styles.input, flex: '2 1 240px' }}
          placeholder="Event ID"
          value={eventId}
          onChange={(e) => setEventId(e.target.value)}
        />
        {input('date', 'Date', { type: 'date' })}
        {input('budget', 'Budget (LKR)', { type: 'number', min: 0 })}
        <select style={styles.input} value={criteria.type} onChange={(e) => setCriteria({ ...criteria, type: e.target.value })}>
          <option value="">Type: event category</option>
          {CATEGORIES.map((c) => <option key={c} value={c}>{c}</option>)}
        </select>
        {input('guests', 'Guests', { type: 'number', min: 1 })}
        <button style={styles.button} type="submit" disabled={loading}>{loading ? 'Finding…' : 'Find performers'}</button>
      </form>

      {error && <p style={styles.error}>{error}</p>}
      {booked && result && (
        <p style={{ ...styles.error, color: '#166534', background: '#f0fdf4' }}>
          {booked} booked as Pending. <Link to={`/events/${result.eventId}/bookings`}>Go to bookings to confirm →</Link>
        </p>
      )}

      {result && (
        <>
          <p style={styles.muted}>
            {result.suggestions.length} suggestion(s)
            {result.criteria.date ? ` for ${String(result.criteria.date).slice(0, 10)}` : ''}
            {result.criteria.type ? ` · type "${result.criteria.type}"` : ''}
          </p>
          {result.suggestions.length === 0 && <p>No available performers match. Try a different date or budget.</p>}
          <section style={{ display: 'grid', gap: 12 }}>
            {result.suggestions.map(({ performer, score, reasons }, index) => (
              <article key={performer._id} style={{ ...styles.card, display: 'grid', gap: 8 }}>
                <div style={{ display: 'flex', justifyContent: 'space-between', gap: 12, alignItems: 'center' }}>
                  <div>
                    <strong>#{index + 1} {performer.name}</strong>{' '}
                    <span style={styles.badge}>{performer.category}</span>
                    <div style={styles.muted}>
                      ★ {performer.rating ?? 0} · LKR {performer.feeMin?.toLocaleString()}–{performer.feeMax?.toLocaleString()}
                    </div>
                  </div>
                  <div style={{ fontSize: 24, fontWeight: 700 }}>{score}<span style={{ fontSize: 13, ...styles.muted }}>/100</span></div>
                </div>
                <div style={{ height: 8, background: '#e2e8f0', borderRadius: 999 }}>
                  <div style={{ width: `${score}%`, height: '100%', background: '#0f766e', borderRadius: 999 }} />
                </div>
                <ul style={{ margin: 0, paddingLeft: 18, fontSize: 13 }}>
                  {reasons.map((r) => <li key={r}>{r}</li>)}
                </ul>
                {bookingFor === performer._id ? (
                  <form onSubmit={(e) => submitBooking(e, performer)} style={{ display: 'flex', gap: 8, flexWrap: 'wrap', alignItems: 'end' }}>
                    <label style={{ display: 'grid', gap: 2, fontSize: 12 }}>Start time
                      <input style={styles.input} type="time" required value={bookForm.startTime} onChange={(e) => setBookForm({ ...bookForm, startTime: e.target.value })} />
                    </label>
                    <label style={{ display: 'grid', gap: 2, fontSize: 12 }}>Minutes
                      <input style={{ ...styles.input, width: 90 }} type="number" min="1" value={bookForm.durationMin} onChange={(e) => setBookForm({ ...bookForm, durationMin: e.target.value })} />
                    </label>
                    <label style={{ display: 'grid', gap: 2, fontSize: 12 }}>Fee (LKR)
                      <input style={{ ...styles.input, width: 120 }} type="number" min="0" value={bookForm.fee} onChange={(e) => setBookForm({ ...bookForm, fee: e.target.value })} />
                    </label>
                    <label style={{ display: 'grid', gap: 2, fontSize: 12, flex: '1 1 160px' }}>Notes
                      <input style={styles.input} value={bookForm.notes} onChange={(e) => setBookForm({ ...bookForm, notes: e.target.value })} />
                    </label>
                    <button style={styles.button} type="submit">Book</button>
                    <button style={styles.secondary} type="button" onClick={() => setBookingFor(null)}>Cancel</button>
                  </form>
                ) : (
                  <div><button style={styles.button} onClick={() => openBooking(performer)}>Book this performer</button></div>
                )}
              </article>
            ))}
          </section>
        </>
      )}
    </main>
  );
}
