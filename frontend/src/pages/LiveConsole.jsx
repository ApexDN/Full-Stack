import React, { useEffect, useState } from 'react';
import { useParams, useSearchParams } from 'react-router-dom';

const API_URL = import.meta.env.VITE_API_URL || 'http://localhost:5000/api';

const styles = {
  page: { fontFamily: 'system-ui', maxWidth: 960, margin: '0 auto', padding: 24 },
  header: { marginBottom: 16 },
  form: { display: 'flex', gap: 8, flexWrap: 'wrap', marginBottom: 20 },
  input: { flex: '1 1 260px', padding: '10px 12px', border: '1px solid #cbd5e1', borderRadius: 8 },
  button: { padding: '10px 16px', border: 0, borderRadius: 8, background: '#0f766e', color: '#fff', cursor: 'pointer' },
  card: { border: '1px solid #e2e8f0', borderRadius: 12, padding: 16, marginBottom: 12, background: '#fff' },
  muted: { color: '#64748b' },
  badge: { display: 'inline-block', padding: '2px 8px', borderRadius: 999, background: '#ecfeff', border: '1px solid #a5f3fc', fontSize: 12 }
};

export default function LiveConsole() {
  const { eventId: routeEventId } = useParams();
  const [searchParams] = useSearchParams();
  const initialEventId = routeEventId || searchParams.get('eventId') || localStorage.getItem('eventId') || '';
  const [eventId, setEventId] = useState(initialEventId);
  const [cues, setCues] = useState([]);
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState('');

  async function loadCues(id = eventId) {
    const cleanId = id.trim();
    if (!cleanId) {
      setError('Enter an event ID first.');
      return;
    }
    localStorage.setItem('eventId', cleanId);
    setLoading(true);
    setError('');
    try {
      const token = localStorage.getItem('token');
      const res = await fetch(`${API_URL}/events/${cleanId}/cues`, {
        headers: token ? { Authorization: `Bearer ${token}` } : {}
      });
      const body = await res.json().catch(() => ({}));
      if (!res.ok || body.success === false) {
        throw new Error(body.message || 'Could not load stage cues');
      }
      setCues(Array.isArray(body.data) ? body.data : []);
    } catch (err) {
      setCues([]);
      setError(err.message);
    } finally {
      setLoading(false);
    }
  }

  useEffect(() => {
    if (initialEventId) loadCues(initialEventId);
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, []);

  return (
    <main style={styles.page}>
      <header style={styles.header}>
        <h1 style={{ margin: '0 0 6px' }}>Live Stage Console</h1>
        <p style={{ ...styles.muted, margin: 0 }}>Run sheet for event day. Enter an event ID to load its stage cues.</p>
      </header>

      <form
        style={styles.form}
        onSubmit={(e) => {
          e.preventDefault();
          loadCues();
        }}
      >
        <input
          style={styles.input}
          value={eventId}
          onChange={(e) => setEventId(e.target.value)}
          placeholder="Event ID"
          aria-label="Event ID"
        />
        <button style={styles.button} type="submit" disabled={loading}>
          {loading ? 'Loading…' : 'Load cues'}
        </button>
      </form>

      {error ? <p>{error}</p> : null}
      {!loading && !error && cues.length === 0 ? <p style={styles.muted}>No cues loaded yet.</p> : null}

      <section>
        {cues.map((cue) => (
          <article key={cue._id} style={styles.card}>
            <div style={{ display: 'flex', justifyContent: 'space-between', gap: 12, flexWrap: 'wrap' }}>
              <strong>{cue.title}</strong>
              <span style={styles.badge}>{cue.status || 'Scheduled'}</span>
            </div>
            <p style={{ ...styles.muted, marginBottom: 4 }}>
              {cue.startTime ? new Date(cue.startTime).toLocaleString() : 'No start time'}
              {cue.durationMin ? ` · ${cue.durationMin} min` : ''}
            </p>
            <p style={{ margin: 0 }}>
              {cue.performerName || 'No performer'}
              {cue.responsible ? ` · ${cue.responsible}` : ''}
            </p>
          </article>
        ))}
      </section>
    </main>
  );
}
