import React, { useEffect, useState } from 'react';
import { useParams, useSearchParams } from 'react-router-dom';
import { io } from 'socket.io-client';
import { API_URL, authHeaders } from '../auth.js';
import EventPicker from '../components/EventPicker.jsx';

const SOCKET_URL = import.meta.env.VITE_SOCKET_URL || API_URL.replace(/\/api\/?$/, '');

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
  const [creating, setCreating] = useState(false);
  const [form, setForm] = useState({ title: '', performerName: '', performerEmail: '', startTime: '', durationMin: 10, responsible: '' });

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
      const res = await fetch(`${API_URL}/events/${cleanId}/cues`, { headers: authHeaders() });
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
      const res = await fetch(`${API_URL}/events/${id}/cues/${cue._id}/status`, {
        method: 'POST',
        headers: authHeaders({ 'Content-Type': 'application/json' }),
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

  async function createCue(e) {
    e.preventDefault();
    const id = (loadedEventId || eventId).trim();
    if (!id) {
      setError('Enter an event ID first.');
      return;
    }
    if (!form.title.trim() || !form.startTime) {
      setError('Cue title and start time are required.');
      return;
    }
    setCreating(true);
    setError('');
    try {
      const res = await fetch(`${API_URL}/events/${id}/cues`, {
        method: 'POST',
        headers: authHeaders({ 'Content-Type': 'application/json' }),
        body: JSON.stringify({
          title: form.title.trim(),
          performerName: form.performerName.trim(),
          performerEmail: form.performerEmail.trim().toLowerCase(),
          startTime: new Date(form.startTime).toISOString(),
          durationMin: Number(form.durationMin) || 10,
          responsible: form.responsible.trim()
        })
      });
      const body = await res.json().catch(() => ({}));
      if (!res.ok || body.success === false) {
        throw new Error(body.message || 'Could not add cue');
      }
      setLoadedEventId(id);
      setCues((prev) => [...prev, body.data].sort((a, b) => new Date(a.startTime || 0) - new Date(b.startTime || 0)));
      setForm({ title: '', performerName: '', performerEmail: '', startTime: '', durationMin: 10, responsible: '' });
    } catch (err) {
      setError(err.message);
    } finally {
      setCreating(false);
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
    socket.on('connect', () => {
      setSocketStatus('Live');
      socket.emit('room:join', { eventId: loadedEventId }, (result) => {
        if (result && result.ok === false) {
          setSocketStatus(`Offline — ${result.error || 'cannot join event room'}`);
        }
      });
    });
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
      socket.emit('room:leave', { eventId: loadedEventId });
      socket.disconnect();
      setSocketStatus('Offline');
    };
  }, [loadedEventId]);

  useEffect(() => {
    if (initialEventId) loadCues(initialEventId);
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, []);

  return (
    <main className="page">
      <header className="hero" style={{ display: 'flex', justifyContent: 'space-between', gap: 16, flexWrap: 'wrap' }}>
        <div>
          <h1>Live Stage Console</h1>
          <p>Run sheet for event day. Pick your event to load its stage cues.</p>
        </div>
        <div style={{ textAlign: 'right' }}>
          <div style={{ fontSize: 32, fontWeight: 800, lineHeight: 1.1 }}>{now.toLocaleTimeString()}</div>
          <div style={{ color: '#cbd5e1' }}>{now.toLocaleDateString()}</div>
          <div style={{ color: '#cbd5e1' }}>Live updates: {socketStatus}</div>
        </div>
      </header>

      <EventPicker value={eventId} onChange={setEventId} onSelect={(id) => loadCues(id)} submitLabel={loading ? 'Loading…' : 'Load cues'} />

      <form onSubmit={createCue} className="form-grid">
        <input className="input" value={form.title} onChange={(e) => setForm({ ...form, title: e.target.value })} placeholder="Cue title *" aria-label="Cue title" />
        <input className="input" value={form.performerName} onChange={(e) => setForm({ ...form, performerName: e.target.value })} placeholder="Performer name" aria-label="Performer name" />
        <input className="input" type="email" value={form.performerEmail} onChange={(e) => setForm({ ...form, performerEmail: e.target.value })} placeholder="Performer email (30/10 min reminders)" aria-label="Performer email" />
        <input className="input" type="datetime-local" value={form.startTime} onChange={(e) => setForm({ ...form, startTime: e.target.value })} aria-label="Start time" />
        <input className="input" type="number" min="1" value={form.durationMin} onChange={(e) => setForm({ ...form, durationMin: e.target.value })} placeholder="Duration (min)" aria-label="Duration in minutes" />
        <input className="input" value={form.responsible} onChange={(e) => setForm({ ...form, responsible: e.target.value })} placeholder="Responsible" aria-label="Responsible" />
        <button className="btn" type="submit" disabled={creating}>
          {creating ? 'Adding…' : 'Add cue'}
        </button>
      </form>

      {error ? <p className="error-box">{error}</p> : null}
      {!loading && !error && cues.length === 0 ? <p className="muted">No cues loaded yet.</p> : null}

      {(() => {
        const nowMs = now.getTime();
        const isActiveCue = (c) => {
          if (!c.startTime || c.status === 'Completed' || c.status === 'Cancelled') return false;
          const s = new Date(c.startTime).getTime();
          const e = s + (Number(c.durationMin) || 10) * 60000;
          return s <= nowMs && nowMs < e;
        };
        const currentCue = cues.find(isActiveCue);
        const nextCue = cues.find((c) => c.startTime && new Date(c.startTime).getTime() > nowMs && c.status !== 'Completed' && c.status !== 'Cancelled' && (!currentCue || c._id !== currentCue._id));
        return (
      <section>
        {cues.map((cue) => {
          const isNow = currentCue && cue._id === currentCue._id;
          const isNext = !isNow && nextCue && cue._id === nextCue._id;
          const isDone = cue.status === 'Completed';
          return (
          <article
            key={cue._id}
            className="card"
            style={{
              border: isNow ? '2px solid #0f766e' : undefined,
              background: isNow ? '#f0fdfa' : isDone ? '#f8fafc' : undefined,
              borderLeft: isNow ? '6px solid #0f766e' : undefined,
              opacity: isDone ? 0.75 : 1,
              boxShadow: isNow ? '0 8px 24px rgba(15, 118, 110, 0.18)' : undefined
            }}
          >
            <div style={{ display: 'flex', justifyContent: 'space-between', gap: 12, flexWrap: 'wrap' }}>
              <strong>{cue.title}</strong>
              <span className="badge" style={isNow ? { background: '#0f766e', color: '#fff', borderColor: '#0f766e', fontWeight: 700 } : undefined}>
                {isNow ? `ON STAGE NOW · ${cue.status || 'Scheduled'}` : isNext ? `NEXT UP · ${cue.status || 'Scheduled'}` : cue.status || 'Scheduled'}
              </span>
            </div>
            <p className="muted" style={{ marginBottom: 4 }}>
              {cue.startTime ? new Date(cue.startTime).toLocaleString() : 'No start time'}
              {cue.durationMin ? ` · ${cue.durationMin} min` : ''}
            </p>
            <p style={{ margin: 0 }}>
              {cue.performerName || 'No performer'}
              {cue.responsible ? ` · ${cue.responsible}` : ''}
            </p>
            <p style={{ margin: '10px 0 0', fontWeight: 600 }}>{countdownText(cue, now)}</p>
            <div style={{ display: 'flex', gap: 6, flexWrap: 'wrap', marginTop: 8 }}>
              <span className="badge" style={cue.reminder30SentAt ? { background: '#dcfce7', borderColor: '#86efac' } : undefined}>
                30-min email: {cue.reminder30SentAt ? `Sent ${new Date(cue.reminder30SentAt).toLocaleString()}` : 'Not sent'}
              </span>
              <span className="badge" style={cue.reminder10SentAt ? { background: '#dcfce7', borderColor: '#86efac' } : undefined}>
                10-min email: {cue.reminder10SentAt ? `Sent ${new Date(cue.reminder10SentAt).toLocaleString()}` : 'Not sent'}
              </span>
            </div>
            {Array.isArray(cue.dispatchLog) && cue.dispatchLog.length > 0 ? (
              <ul className="muted" style={{ margin: '8px 0 0', paddingLeft: 18, fontSize: 13 }}>
                {cue.dispatchLog.map((entry, i) => (
                  <li key={i}>
                    {entry.type} · {entry.status} · {entry.sentAt ? new Date(entry.sentAt).toLocaleString() : ''}
                    {entry.error ? ` · ${entry.error}` : ''}
                  </li>
                ))}
              </ul>
            ) : null}
            <div style={{ display: 'flex', gap: 8, flexWrap: 'wrap', marginTop: 12 }}>
              {['Ready', 'In Progress', 'Completed'].map((status) => {
                const active = cue.status === status;
                return (
                  <button
                    key={status}
                    type="button"
                    className={`btn-small${active ? ' active' : ''}`}
                    disabled={savingId === cue._id}
                    onClick={() => updateStatus(cue, status)}
                  >
                    {status}
                  </button>
                );
              })}
            </div>
          </article>
          );
        })}
      </section>
        );
      })()}
    </main>
  );
}
