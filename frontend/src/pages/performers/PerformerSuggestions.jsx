// Chamika — smart performer suggestions for an event, with booking
import React, { useState } from 'react';
import { Link, useParams } from 'react-router-dom';
import { performerApi, CATEGORIES } from '../../api/performerApi.js';
import EventPicker from '../../components/EventPicker.jsx';
import PerformerShell, { darkLabel, primaryBtn, row, successBox } from './PerformerShell.jsx';

const isId = (v) => /^[0-9a-fA-F]{24}$/.test(String(v || '').trim());
const scoreColor = (s) => (s >= 80 ? '#c5fe32' : s >= 50 ? '#d3bbff' : '#ffb783');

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

  async function search(id = eventId) {
    const clean = String(id || '').trim();
    if (!isId(clean)) {
      setError('Choose an event (or paste a valid 24-character event ID).');
      return;
    }
    localStorage.setItem('eventId', clean);
    setLoading(true);
    setError('');
    setBooked('');
    try {
      setResult(await performerApi.suggestions(clean, criteria));
    } catch (err) {
      setError(err.message);
      setResult(null);
    } finally {
      setLoading(false);
    }
  }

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

  const input = (key, label, props = {}) => (
    <label style={darkLabel}>
      {label}
      <input className="stitch-dark-input" value={criteria[key]} onChange={(e) => setCriteria({ ...criteria, [key]: e.target.value })} {...props} />
    </label>
  );

  const suggestions = result?.suggestions || [];

  return (
    <PerformerShell
      title="Smart Suggestions"
      actions={(
        <>
          <Link className="stitch-btn-secondary-dark" to="/performers">Catalogue</Link>
          {result ? <Link className="stitch-btn-secondary-dark" to={`/events/${result.eventId}/bookings`}>Bookings</Link> : null}
        </>
      )}
    >
      <section className="stitch-tasks-head">
        <div>
          <h1 className="stitch-tasks-title">Smart Performer Suggestions</h1>
          <p className="stitch-tasks-sub">
            Ranked out of 100: availability 40 · budget 20 · type/theme 20 · guest fit 10 · no clashes 10.
            Empty fields use the event&apos;s own date, category and guest count.
          </p>
        </div>
      </section>

      <EventPicker
        value={eventId}
        onChange={setEventId}
        onSelect={(id) => { if (isId(id)) search(id); }}
        submitLabel={loading ? 'Finding…' : 'Load'}
        className="stitch-pick"
        inputClassName="stitch-dark-input"
        buttonClassName="stitch-btn-secondary-dark"
      />

      <form className="stitch-addform" onSubmit={(e) => { e.preventDefault(); search(); }} style={{ alignItems: 'end' }}>
        {input('date', 'Date', { type: 'date' })}
        {input('budget', 'Budget (LKR)', { type: 'number', min: 0, placeholder: 'e.g. 100000' })}
        <label style={darkLabel}>
          Type / theme
          <select className="stitch-dark-input" value={criteria.type} onChange={(e) => setCriteria({ ...criteria, type: e.target.value })}>
            <option value="">Event category</option>
            {CATEGORIES.map((c) => <option key={c} value={c}>{c}</option>)}
          </select>
        </label>
        {input('guests', 'Guests', { type: 'number', min: 1 })}
        <button className="stitch-btn-primary" style={{ ...primaryBtn, height: 42 }} type="submit" disabled={loading}>
          {loading ? 'Finding…' : 'Find performers'}
        </button>
      </form>

      {error ? <p className="stitch-error" role="alert" style={{ margin: 0 }}>{error}</p> : null}
      {booked && result ? (
        <p style={successBox}>
          {booked} booked as Pending. <Link to={`/events/${result.eventId}/bookings`} style={{ textDecoration: 'underline' }}>Go to bookings to confirm →</Link>
        </p>
      ) : null}

      {result ? (
        <section className="stitch-task-list">
          <div className="stitch-task-list-head">
            <h2 className="stitch-task-list-title">{suggestions.length} suggestion(s)</h2>
            <span className="stitch-tpl-count">
              {result.criteria.date ? String(result.criteria.date).slice(0, 10) : 'no date'}
              {result.criteria.type ? ` · ${result.criteria.type}` : ''}
              {result.criteria.guests ? ` · ${result.criteria.guests} guests` : ''}
            </span>
          </div>

          {suggestions.length === 0 ? (
            <div style={row}><p className="stitch-task-meta" style={{ margin: 0 }}>No available performers match. Try a different date or budget.</p></div>
          ) : null}

          {suggestions.map(({ performer, score, reasons }, index) => (
            <div key={performer._id} style={{ ...row, flexDirection: 'column', alignItems: 'stretch' }}>
              <div style={{ display: 'flex', justifyContent: 'space-between', gap: 16, alignItems: 'center' }}>
                <div className="stitch-task-main">
                  <span className="stitch-tpl-pill">#{index + 1}</span>
                  <div>
                    <p className="stitch-task-title">{performer.name} <span className="stitch-tpl-pill alt" style={{ marginLeft: 6 }}>{performer.category}</span></p>
                    <p className="stitch-task-meta">★ {performer.rating ?? 0} · LKR {(performer.feeMin || 0).toLocaleString()}–{(performer.feeMax || 0).toLocaleString()}</p>
                  </div>
                </div>
                <div className="stitch-task-side">
                  <span className="stitch-metric-value" style={{ color: scoreColor(score) }}>{score}<span className="stitch-metric-sub">/100</span></span>
                </div>
              </div>

              <div style={{ height: 6, background: '#221e28', borderRadius: 999 }}>
                <div style={{ width: `${score}%`, height: '100%', background: scoreColor(score), borderRadius: 999 }} />
              </div>

              <ul className="stitch-task-meta" style={{ margin: 0, paddingLeft: 18, lineHeight: 1.7 }}>
                {reasons.map((r) => <li key={r}>{r}</li>)}
              </ul>

              {bookingFor === performer._id ? (
                <form className="stitch-addform" onSubmit={(e) => submitBooking(e, performer)} style={{ background: '#1e1a24', alignItems: 'end' }}>
                  <label style={darkLabel}>Start time
                    <input className="stitch-dark-input" type="time" required value={bookForm.startTime} onChange={(e) => setBookForm({ ...bookForm, startTime: e.target.value })} />
                  </label>
                  <label style={darkLabel}>Minutes
                    <input className="stitch-dark-input" type="number" min="1" value={bookForm.durationMin} onChange={(e) => setBookForm({ ...bookForm, durationMin: e.target.value })} />
                  </label>
                  <label style={darkLabel}>Fee (LKR)
                    <input className="stitch-dark-input" type="number" min="0" value={bookForm.fee} onChange={(e) => setBookForm({ ...bookForm, fee: e.target.value })} />
                  </label>
                  <label style={darkLabel}>Notes
                    <input className="stitch-dark-input" value={bookForm.notes} onChange={(e) => setBookForm({ ...bookForm, notes: e.target.value })} />
                  </label>
                  <div style={{ display: 'flex', gap: 8 }}>
                    <button className="stitch-btn-primary" style={primaryBtn} type="submit">Book</button>
                    <button className="stitch-btn-secondary-dark" type="button" onClick={() => setBookingFor(null)}>Cancel</button>
                  </div>
                </form>
              ) : (
                <div>
                  <button className="stitch-btn-primary" style={primaryBtn} type="button" onClick={() => openBooking(performer)}>Book this performer</button>
                </div>
              )}
            </div>
          ))}
        </section>
      ) : null}
    </PerformerShell>
  );
}
