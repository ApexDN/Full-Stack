// Chamika — monthly availability calendar for one performer
import React, { useEffect, useMemo, useState } from 'react';
import { Link, useParams } from 'react-router-dom';
import { performerApi } from '../../api/performerApi.js';
import PerformerShell from './PerformerShell.jsx';

// Colours follow the Stitch badge palette (done / blocked / neutral)
const STATUS = {
  available: { label: 'Available', background: '#dcfce7', color: '#14532d', border: '#15803d' },
  booked: { label: 'Booked', background: '#ffdad6', color: '#93000a', border: '#ba1a1a' },
  blocked: { label: 'Blocked', background: '#37333e', color: '#ccc3d8', border: '#8a7f99' }
};
const WEEKDAYS = ['Mon', 'Tue', 'Wed', 'Thu', 'Fri', 'Sat', 'Sun'];

// All dates are handled as UTC "YYYY-MM-DD" keys, matching the backend
const keyOf = (y, m, d) => new Date(Date.UTC(y, m, d)).toISOString().slice(0, 10);

export default function PerformerAvailability() {
  const { id } = useParams();
  const today = new Date();
  const todayKey = keyOf(today.getFullYear(), today.getMonth(), today.getDate());
  const [month, setMonth] = useState({ y: today.getFullYear(), m: today.getMonth() });
  const [performer, setPerformer] = useState(null);
  const [mode, setMode] = useState('available');
  const [error, setError] = useState('');
  const [saving, setSaving] = useState(false);

  useEffect(() => {
    performerApi.get(id).then(setPerformer).catch((err) => setError(err.message));
  }, [id]);

  const statusByDay = useMemo(() => {
    const map = {};
    (performer?.availability || []).forEach((s) => { map[s.date.slice(0, 10)] = s.status; });
    return map;
  }, [performer]);

  const cells = useMemo(() => {
    const first = new Date(Date.UTC(month.y, month.m, 1));
    const offset = (first.getUTCDay() + 6) % 7; // Monday first
    const daysInMonth = new Date(Date.UTC(month.y, month.m + 1, 0)).getUTCDate();
    const list = Array.from({ length: offset }, () => null);
    for (let d = 1; d <= daysInMonth; d += 1) list.push({ d, key: keyOf(month.y, month.m, d) });
    return list;
  }, [month]);

  const monthKeyPrefix = keyOf(month.y, month.m, 1).slice(0, 7);
  const counts = Object.entries(statusByDay).reduce((acc, [k, s]) => {
    if (k.startsWith(monthKeyPrefix)) acc[s] = (acc[s] || 0) + 1;
    return acc;
  }, {});

  async function clickDay(key) {
    setSaving(true);
    setError('');
    try {
      const status = statusByDay[key] === mode ? 'clear' : mode; // clicking the same status again clears it
      const availability = await performerApi.setAvailability(id, [key], status);
      setPerformer({ ...performer, availability });
    } catch (err) {
      setError(err.message);
    } finally {
      setSaving(false);
    }
  }

  const shift = (n) => setMonth(({ y, m }) => {
    const d = new Date(Date.UTC(y, m + n, 1));
    return { y: d.getUTCFullYear(), m: d.getUTCMonth() };
  });

  const monthName = new Date(Date.UTC(month.y, month.m, 1))
    .toLocaleString('en-GB', { month: 'long', year: 'numeric', timeZone: 'UTC' });

  return (
    <PerformerShell
      title="Availability"
      actions={<Link className="stitch-btn-secondary-dark" to="/performers">← Back to catalogue</Link>}
    >
      <section className="stitch-tasks-head">
        <div>
          <h1 className="stitch-tasks-title">{performer ? performer.name : 'Performer'} — Availability</h1>
          <p className="stitch-tasks-sub">Pick a status, then click dates to mark them. Click a date again to clear it.</p>
        </div>
        <div className="stitch-seg" role="group" aria-label="Status to apply">
          {Object.entries(STATUS).map(([key, s]) => (
            <button key={key} type="button" className={mode === key ? 'active' : ''} onClick={() => setMode(key)}>
              {s.label}
            </button>
          ))}
        </div>
      </section>

      {error ? <p className="stitch-error" role="alert" style={{ margin: 0 }}>{error}</p> : null}

      <section className="stitch-metrics">
        {Object.entries(STATUS).map(([key, s]) => (
          <article key={key} className="stitch-metric">
            <span className="stitch-metric-label">{s.label} days</span>
            <span className="stitch-metric-value" style={{ color: key === 'available' ? '#c5fe32' : key === 'booked' ? '#ffb4ab' : '#ccc3d8' }}>
              {counts[key] || 0}
            </span>
            <span className="stitch-metric-sub">in {monthName}</span>
          </article>
        ))}
        <article className="stitch-metric">
          <span className="stitch-metric-label">Applying</span>
          <span className="stitch-metric-value">{STATUS[mode].label}</span>
          <span className="stitch-metric-sub">{saving ? 'Saving…' : 'Click a date'}</span>
        </article>
      </section>

      <section className="stitch-panel">
        <div className="stitch-cal-head">
          <div>
            <h2 className="stitch-cal-title">Monthly Calendar</h2>
            <p className="stitch-cal-sub">Dates are shared with the suggestion engine and bookings</p>
          </div>
          <div style={{ display: 'flex', alignItems: 'center', gap: 8 }}>
            <button className="stitch-icon-btn" type="button" onClick={() => shift(-1)} aria-label="Previous month">
              <span className="material-symbols-outlined">chevron_left</span>
            </button>
            <span className="stitch-cal-month">{monthName}</span>
            <button className="stitch-icon-btn" type="button" onClick={() => shift(1)} aria-label="Next month">
              <span className="material-symbols-outlined">chevron_right</span>
            </button>
          </div>
        </div>

        <div style={{ display: 'grid', gridTemplateColumns: 'repeat(7, 1fr)', gap: 6, padding: 16 }}>
          {WEEKDAYS.map((w) => (
            <div key={w} className="stitch-day-name" style={{ textAlign: 'center', paddingBottom: 4 }}>{w}</div>
          ))}
          {cells.map((cell, i) => {
            if (!cell) return <div key={`blank-${i}`} />;
            const status = statusByDay[cell.key];
            const s = STATUS[status];
            const isToday = cell.key === todayKey;
            return (
              <button
                key={cell.key}
                type="button"
                disabled={saving}
                onClick={() => clickDay(cell.key)}
                title={s ? s.label : 'Not set'}
                style={{
                  height: 64,
                  borderRadius: 8,
                  cursor: 'pointer',
                  textAlign: 'left',
                  padding: 8,
                  font: 'inherit',
                  border: `1px solid ${s ? s.border : isToday ? '#c5fe32' : '#4a4455'}`,
                  background: s ? s.background : '#221e28',
                  color: s ? s.color : '#e8dfEE'
                }}
              >
                <span className="stitch-day-num" style={{ color: 'inherit' }}>{cell.d}</span>
                {s ? <div style={{ fontSize: 11, fontWeight: 600, marginTop: 6 }}>{s.label}</div> : null}
              </button>
            );
          })}
        </div>

        <div className="stitch-cal-foot">
          <span>Click the same status again to clear a day</span>
          <span>{saving ? 'Saving…' : 'Saved'}</span>
        </div>
      </section>
    </PerformerShell>
  );
}
