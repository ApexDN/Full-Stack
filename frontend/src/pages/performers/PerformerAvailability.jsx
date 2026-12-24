// Chamika — monthly availability calendar for one performer
import React, { useEffect, useMemo, useState } from 'react';
import { Link, useParams } from 'react-router-dom';
import { performerApi, styles } from '../../api/performerApi.js';

const COLORS = {
  available: { background: '#dcfce7', border: '#86efac', label: 'Available' },
  booked: { background: '#fee2e2', border: '#fca5a5', label: 'Booked' },
  blocked: { background: '#e2e8f0', border: '#94a3b8', label: 'Blocked' }
};
const WEEKDAYS = ['Mon', 'Tue', 'Wed', 'Thu', 'Fri', 'Sat', 'Sun'];

// All dates are handled as UTC "YYYY-MM-DD" keys, matching the backend
const keyOf = (y, m, d) => new Date(Date.UTC(y, m, d)).toISOString().slice(0, 10);

export default function PerformerAvailability() {
  const { id } = useParams();
  const today = new Date();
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
    <main style={styles.page}>
      <Link to="/performers" style={styles.muted}>← Back to catalogue</Link>
      <h1 style={{ marginBottom: 4 }}>Availability{performer ? ` — ${performer.name}` : ''}</h1>
      <p style={styles.muted}>Pick a status, then click dates to mark them. Click a date again to clear it.</p>

      {error && <p style={styles.error}>{error}</p>}

      <div style={{ display: 'flex', gap: 8, margin: '12px 0', flexWrap: 'wrap', alignItems: 'center' }}>
        {Object.entries(COLORS).map(([key, c]) => (
          <button
            key={key}
            onClick={() => setMode(key)}
            style={{
              ...styles.secondary,
              background: c.background,
              borderColor: mode === key ? '#0f172a' : c.border,
              fontWeight: mode === key ? 700 : 400
            }}
          >
            {c.label}
          </button>
        ))}
        {saving && <span style={styles.muted}>Saving…</span>}
      </div>

      <section style={styles.card}>
        <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', marginBottom: 12 }}>
          <button style={styles.secondary} onClick={() => shift(-1)}>‹ Prev</button>
          <strong>{monthName}</strong>
          <button style={styles.secondary} onClick={() => shift(1)}>Next ›</button>
        </div>
        <div style={{ display: 'grid', gridTemplateColumns: 'repeat(7, 1fr)', gap: 6 }}>
          {WEEKDAYS.map((w) => <div key={w} style={{ textAlign: 'center', fontSize: 12, ...styles.muted }}>{w}</div>)}
          {cells.map((cell, i) => {
            if (!cell) return <div key={`blank-${i}`} />;
            const status = statusByDay[cell.key];
            const c = COLORS[status];
            return (
              <button
                key={cell.key}
                disabled={saving}
                onClick={() => clickDay(cell.key)}
                title={status ? COLORS[status].label : 'Not set'}
                style={{
                  height: 56,
                  borderRadius: 8,
                  cursor: 'pointer',
                  border: `1px solid ${c ? c.border : '#e2e8f0'}`,
                  background: c ? c.background : '#fff',
                  textAlign: 'left',
                  padding: 6,
                  fontSize: 13
                }}
              >
                {cell.d}
                {status && <div style={{ fontSize: 10, marginTop: 4 }}>{c.label}</div>}
              </button>
            );
          })}
        </div>
      </section>
    </main>
  );
}
