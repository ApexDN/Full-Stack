import React, { useEffect, useState } from 'react';
import { Link } from 'react-router-dom';
import { io } from 'socket.io-client';
import { Sidebar, c, motionCss, scrollMarker } from './Finance.jsx';

const API_URL = import.meta.env.VITE_API_URL || 'http://localhost:5000/api';
const pill = { padding: '10px 20px', borderRadius: 999, border: `1px solid ${c.line}`, background: c.panel, color: c.text, cursor: 'pointer', fontWeight: 600, textDecoration: 'none' };
const lime = { ...pill, background: '#D4FC62', color: '#1E2A00' };
// Icon, colours, source name and button for each kind of notification
const KINDS = {
  booking: ['artist', '#7D39EB', '#FFFFFF', 'Performer bookings', null, ''],
  cue: ['timer', '#D3BBFF', '#2A0066', 'Live Stage Console', '/console', 'Open Console'],
  'cue-reminder': ['schedule_send', '#D4FC62', '#1E2A00', 'Live Stage Console', '/console', 'Open Console'],
  expense: ['warning', '#FFF1CC', '#6B4A00', 'Expenses & P&L', '/finance', 'View Expenses'],
  update: ['check_circle', '#E3F9E9', '#1F4D2E', 'Event updates', null, '']
};
const TABS = [['all', 'All'], ['cue-reminder', 'Auto-Emails'], ['booking', 'Talent']];
export default function Notifications() {
  const [items, setItems] = useState([]);
  const [tab, setTab] = useState('all');
  const [error, setError] = useState('');
  const [loading, setLoading] = useState(true);

  async function api(path = '', method = 'GET') {
    const res = await fetch(`${API_URL}/notifications${path}`, {
      method, headers: { Authorization: `Bearer ${localStorage.getItem('token')}` }
    });
    const json = await res.json().catch(() => ({}));
    if (!res.ok) throw new Error(json.message || 'Request failed');
    return json.data;
  }

  async function run(path) {
    setError('');
    try {
      if (path) await api(path, 'PATCH');
      setItems(await api());
    } catch (err) { setError(err.message); }
    setLoading(false);
  }

  useEffect(() => {
    run();
    const socket = io(API_URL.replace(/\/api$/, ''), { auth: { token: localStorage.getItem('token') } });
    socket.on('notification.new', () => run());
    return () => socket.disconnect();
  }, []);

  const unread = items.filter((n) => !n.read).length;
  const shown = items.filter((n) => tab === 'all' || n.type === tab);

  return (
    <div className="amasha-page" style={{ display: 'flex', minHeight: '100vh', color: c.text, fontFamily: '"Hanken Grotesk", sans-serif', background: `radial-gradient(circle at 20% 10%, #35215a, transparent 45%), radial-gradient(circle at 100% 20%, #23281f, transparent 40%), ${c.bg}` }}>
      <style>{'body { margin: 0 }' + motionCss}</style>
      {scrollMarker}
      <link rel="stylesheet" href="https://fonts.googleapis.com/css2?family=Outfit:wght@600&family=Hanken+Grotesk:wght@400;600&display=swap" />
      <link rel="stylesheet" href="https://fonts.googleapis.com/css2?family=Material+Symbols+Outlined" />
      <Sidebar active="/notifications" unread={unread} />
      <div style={{ flex: 1, minWidth: 0 }}>
        <header style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', gap: 8, padding: '16px 24px', background: c.panel, borderBottom: `1px solid ${c.line}` }}>
          <div><span style={{ color: c.muted }}>Organizer</span> &rsaquo; <b>Notifications</b></div>
          <div style={{ display: 'flex', gap: 12 }}>
            <button style={pill} onClick={() => run('/read-all')}>Mark All Read</button>
          </div>
        </header>
        <main style={{ maxWidth: 1000, margin: '0 auto', padding: 24 }}>
          <div className="anim-stagger" style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', flexWrap: 'wrap', gap: 12 }}>
            <div>
              <h1 style={{ fontFamily: 'Outfit, sans-serif', marginBottom: 4 }}>Notifications &amp; Auto-Email Log</h1>
              <p style={{ color: c.muted }}>Real-time stage cue dispatches, performer confirmations, and venue approvals.</p>
            </div>
            <div style={{ display: 'flex', gap: 10 }}>
              {TABS.map(([key, label]) => <button key={key} style={tab === key ? lime : pill} onClick={() => setTab(key)}>{key === 'all' ? `All (${unread} Unread)` : label}</button>)}
            </div>
          </div>
          {error && <p style={{ color: c.red }}>{error}</p>}
          <section style={{ background: c.panel, border: `1px solid ${c.line}`, borderRadius: 24, overflow: 'hidden', marginTop: 16 }}>
            {shown.map((n, i) => {
              const [icon, bg, fg, source, to, action] = KINDS[n.type] || KINDS.update;
              return <article key={n._id} style={{ display: 'flex', gap: 24, alignItems: 'flex-start', padding: 30, borderTop: i ? `1px solid ${c.line}` : 0 }}>
                <span className="material-symbols-outlined" style={{ background: bg, color: fg, borderRadius: 999, padding: 16 }}>{icon}</span>
                <div style={{ flex: 1 }}>
                  <b>{n.message}</b>
                  {!n.read && <button onClick={() => run(`/${n._id}/read`)} title="Mark as read" style={{ marginLeft: 12, border: 0, borderRadius: 999, padding: '3px 14px', background: '#D4FC62', color: '#1E2A00', fontWeight: 600, cursor: 'pointer' }}>Unread</button>}
                  <p style={{ color: c.muted, margin: '8px 0 0', fontFamily: 'monospace' }}>{new Date(n.createdAt).toLocaleString()} · {source}</p>
                </div>
                {to && <Link to={to} style={pill}>{action}</Link>}
              </article>;
            })}
            {loading && <div className="anim-shimmer" style={{ height: 90, margin: 30 }}>Loading</div>}
            {!loading && !error && !shown.length && <p style={{ padding: 30, margin: 0 }}>No notifications yet.</p>}
          </section>
        </main>
      </div>
    </div>
  );
}
