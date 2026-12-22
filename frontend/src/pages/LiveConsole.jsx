import React, { useEffect, useState } from 'react';
import { useParams, useSearchParams } from 'react-router-dom';
import { io } from 'socket.io-client';

const API_URL = import.meta.env.VITE_API_URL || 'http://localhost:5000/api';
const SOCKET_URL = import.meta.env.VITE_SOCKET_URL || API_URL.replace(/\/api\/?$/, '');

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

function formatDuration(ms) {
  const totalSec = Math.max(0, Math.floor(ms / 1000));
  const h = Math.floor(totalSec / 3600);
  const m = Math.floor((totalSec % 3600) / 60);
  const s = totalSec % 60;
  if (h > 0) return `${h}h ${m}m ${s}s`;
  return `${m}m ${s}s`;
}

function countdownText(cue, now) {
  if (!cue.startTime) return '';
  const start = new Date(cue.startTime).getTime();
  const end = start + (Number(cue.durationMin) || 10) * 60000;
  const t = now.getTime();
  if (t < start) return `Starts in ${formatDuration(start - t)}`;
  if (t < end) return `Live now · ends in ${formatDuration(end - t)}`;
  return 'Ended';
}

export default function LiveConsole() {
  const { eventId: routeEventId } = useParams();
  const [searchParams] = useSearchParams();
  const initialEventId = routeEventId || searchParams.get('eventId') || localStorage.getItem('eventId') || '';
  const [eventId, setEventId] = useState(initialEventId);
  const [loadedEventId, setLoadedEventId] = useState('');
  const [cues, setCues] = useState([]);
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState('');
  const [now, setNow] = useState(new Date());
  const [savingId, setSavingId] = useState('');
  const [socketStatus, setSocketStatus] = useState('Offline');

  async function loadCues(id = eventId) {
    const cleanId = id.trim();
    if (!cleanId) {
      setError('Enter an event ID first.');
      return;
    }
    localStorage.setItem('eventId', cleanId);
    setLoadedEventId(cleanId);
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

  async function updateStatus(cue, status) {
    const id = (loadedEventId || eventId).trim();
    if (!id) return;
    setSavingId(cue._id);
    setError('');
    try {
      const token = localStorage.getItem('token');
      const res = await fetch(`${API_URL}/events/${id}/cues/${cue._id}/status`, {
        method: 'POST',
        headers: {
          'Content-Type': 'application/json',
          ...(token ? { Authorization: `Bearer ${token}` } : {})
        },
        body: JSON.stringify({ status })
      });
      const body = await res.json().catch(() => ({}));
      if (!res.ok || body.success === false) {
        throw new Error(body.message || 'Could not update status');
      }
      setCues((prev) => prev.map((c) => (c._id === cue._id ? body.data : c)));
    } catch (err) {
      setError(err.message);
    } finally {
      setSavingId('');
    }
  }

  useEffect(() => {
    const timer = setInterval(() => setNow(new Date()), 1000);
    return () => clearInterval(timer);
  }, []);

  useEffect(() => {
    if (!loadedEventId) return undefined;
    const token = localStorage.getItem('token') || '';
    const socket = io(SOCKET_URL, {
      auth: { token },
      transports: ['websocket']
    });
    setSocketStatus('Connecting…');
    socket.on('connect', () => setSocketStatus('Live'));
    socket.on('disconnect', () => setSocketStatus('Offline'));
    socket.on('connect_error', () => setSocketStatus('Offline — login token needed'));
    socket.on('cue.updated', (payload) => {
      const cue = payload?.cue || payload?.data || payload;
      if (!cue || !cue._id) return;
      if (payload?.eventId && payload.eventId !== loadedEventId) return;
      setCues((prev) => {
        let next;
        if (payload?.action === 'deleted') {
          next = prev.filter((c) => c._id !== cue._id);
        } else if (prev.some((c) => c._id === cue._id)) {
          next = prev.map((c) => (c._id === cue._id ? cue : c));
        } else {
          next = [...prev, cue];
        }
        return next.sort((a, b) => new Date(a.startTime || 0) - new Date(b.startTime || 0));
      });
    });
    return () => {
      socket.disconnect();
      setSocketStatus('Offline');
    };
  }, [loadedEventId]);

  useEffect(() => {
    if (initialEventId) loadCues(initialEventId);
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, []);

  return (
    <main style={styles.page}>
      <header style={{ ...styles.header, display: 'flex', justifyContent: 'space-between', gap: 16, flexWrap: 'wrap', alignItems: 'flex-start' }}>
        <div>
          <h1 style={{ margin: '0 0 6px' }}>Live Stage Console</h1>
          <p style={{ ...styles.muted, margin: 0 }}>Run sheet for event day. Enter an event ID to load its stage cues.</p>
        </div>
        <div style={{ textAlign: 'right' }}>
          <div style={{ fontSize: 28, fontWeight: 700, lineHeight: 1 }}>{now.toLocaleTimeString()}</div>
          <div style={styles.muted}>{now.toLocaleDateString()}</div>
          <div style={styles.muted}>Live updates: {socketStatus}</div>
        </div>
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
            <p style={{ margin: '10px 0 0', fontWeight: 600 }}>{countdownText(cue, now)}</p>
            <div style={{ display: 'flex', gap: 8, flexWrap: 'wrap', marginTop: 12 }}>
              {['Ready', 'In Progress', 'Completed'].map((status) => {
                const active = cue.status === status;
                return (
                  <button
                    key={status}
                    type="button"
                    disabled={savingId === cue._id}
                    onClick={() => updateStatus(cue, status)}
                    style={{
                      padding: '8px 12px',
                      borderRadius: 8,
                      border: active ? '1px solid transparent' : '1px solid #cbd5e1',
                      background: active ? '#0f766e' : '#fff',
                      color: active ? '#fff' : '#0f172a',
                      cursor: savingId === cue._id ? 'wait' : 'pointer'
                    }}
                  >
                    {status}
                  </button>
                );
              })}
            </div>
          </article>
        ))}
      </section>
    </main>
  );
}
