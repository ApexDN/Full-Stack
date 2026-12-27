import React, { useEffect, useRef, useState } from 'react';
import { io } from 'socket.io-client';
import { Sidebar, c } from './Finance.jsx';
import { API_URL, authHeaders, fetchMyEvents, getUser } from '../auth.js';
import './tickets.css';

const box = { background: c.panel, border: `1px solid ${c.line}`, borderRadius: 16, padding: 24 };
const input = { padding: 12, border: `1px solid ${c.line}`, borderRadius: 8, background: c.bg, color: c.text, width: '100%', boxSizing: 'border-box', fontSize: 16 };
const primary = { padding: '12px 24px', border: 0, borderRadius: 999, background: '#D4FC62', color: '#1E2A00', fontWeight: 600, cursor: 'pointer' };

// Colour + title 
const LOOK = {
  ok: { color: c.lime, title: '✅ Let them in' },
  used: { color: c.orange, title: '⚠️ Already used' },
  bad: { color: c.red, title: '❌ Not valid' }
};

export default function GateCheckin() {
  const user = getUser();
  const allowed = user && ['member', 'organizer', 'platform_admin'].includes(user.role);
  const [events, setEvents] = useState([]);
  const [eventId, setEventId] = useState('');
  const [summary, setSummary] = useState(null);
  const [scan, setScan] = useState('');
  const [result, setResult] = useState(null);
  const [log, setLog] = useState([]);
  const inputRef = useRef(null);

  useEffect(() => { if (allowed) fetchMyEvents().then(setEvents); }, []);

  async function loadSummary(id = eventId) {
    if (!id) return;
    const res = await fetch(`${API_URL}/events/${id}/ticket-summary`, { headers: authHeaders() });
    const json = await res.json().catch(() => ({}));
    if (res.ok) setSummary(json.data);
  }

  // Load counts and listen for live ticket.updated events for the chosen event
  useEffect(() => {
    setSummary(null); setResult(null); setLog([]);
    if (!eventId) return undefined;
    loadSummary(eventId);
    const socket = io(API_URL.replace(/\/api$/, ''), { auth: { token: localStorage.getItem('token') } });
    socket.on('connect', () => socket.emit('room:join', { eventId }));
    socket.on('ticket.updated', () => loadSummary(eventId));
    return () => socket.disconnect();
  }, [eventId]);

  async function verify(e) {
    e.preventDefault();
    const value = scan.trim();
    if (!value) return;
    // QR text starts with "EF." 
    const body = value.startsWith('EF.') ? { eventId, qr: value } : { eventId, code: value };
    const res = await fetch(`${API_URL}/checkin/verify`, {
      method: 'POST',
      headers: authHeaders({ 'Content-Type': 'application/json' }),
      body: JSON.stringify(body)
    });
    const json = await res.json().catch(() => ({}));
    const kind = res.ok ? 'ok' : res.status === 409 ? 'used' : 'bad';
    const entry = { kind, message: json.message, data: json.data, at: new Date().toLocaleTimeString() };
    setResult(entry);
    setLog((old) => [entry, ...old].slice(0, 8));
    setScan('');
    inputRef.current?.focus();
  }

  if (!allowed) {
    return <main className="tix-root" style={{ minHeight: '100vh', background: c.bg, color: c.text, padding: 40 }}>
      <p>Gate check-in is for organizers and platform admins only. Please log in with an organizer account.</p>
    </main>;
  }

  const look = result && LOOK[result.kind];

  return (
    <div style={{ display: 'flex', minHeight: '100vh', background: c.bg, color: c.text, fontFamily: 'Hanken Grotesk, sans-serif' }}>
      <Sidebar active="/checkin" />
      <main className="tix-root" style={{ flex: 1, padding: 40 }}>
        <h1 style={{ fontFamily: 'Outfit, sans-serif', margin: 0 }}>Gate Check-in</h1>
        <p style={{ color: c.muted }}>Scan the attendee's QR pass, or type the ticket code if the camera can't read it.</p>

        <select value={eventId} onChange={(e) => setEventId(e.target.value)} style={{ ...input, maxWidth: 480 }}>
          <option value="">— Select your event —</option>
          {events.map((ev) => <option key={ev._id} value={ev._id}>{ev.title}</option>)}
        </select>

        {summary && (
          <div className="anim-stagger" style={{ display: 'grid', gridTemplateColumns: 'repeat(4, 1fr)', gap: 16, margin: '24px 0', maxWidth: 900 }}>
            {[['Checked in', summary.checkIns], ['Tickets sold', summary.sold], ['Remaining', summary.remaining], ['Revenue', 'Rs. ' + summary.revenue.toLocaleString()]].map(([k, v]) => (
              <div key={k} className="tix-card" style={box}><p style={{ color: c.muted, margin: 0, fontSize: 13 }}>{k}</p><b style={{ fontSize: 26 }}>{v}</b></div>
            ))}
          </div>
        )}

        {eventId && (
          <form onSubmit={verify} style={{ ...box, maxWidth: 900, display: 'flex', gap: 12 }}>
            <input ref={inputRef} autoFocus value={scan} onChange={(e) => setScan(e.target.value)} placeholder="Scan QR or type code, e.g. 06FD6-DA87E" style={input} />
            <button type="submit" style={primary}>Check in</button>
          </form>
        )}

        {result && (
          <div style={{ ...box, maxWidth: 900, marginTop: 16, borderColor: look.color, borderWidth: 2 }}>
            <h2 style={{ fontFamily: 'Outfit, sans-serif', margin: 0, color: look.color }}>{look.title}</h2>
            <p style={{ margin: '8px 0 0' }}>{result.message}</p>
            {result.data && <p style={{ margin: '4px 0 0', fontSize: 20 }}><b>{result.data.holderName}</b> · {result.data.tier} · {result.data.code}</p>}
          </div>
        )}

        {log.length > 0 && (
          <div style={{ maxWidth: 900, marginTop: 24 }}>
            <h3 style={{ fontFamily: 'Outfit, sans-serif' }}>Recent scans</h3>
            {log.map((l, i) => (
              <p key={i} style={{ margin: '4px 0', color: LOOK[l.kind].color }}>{l.at} — {l.data?.holderName || ''} {l.message}</p>
            ))}
          </div>
        )}
      </main>
    </div>
  );
}