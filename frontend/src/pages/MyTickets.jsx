import React, { useEffect, useState } from 'react';
import { Link } from 'react-router-dom';
import { c } from './Finance.jsx';
import { API_URL, authHeaders, getUser } from '../auth.js';
import './tickets.css';

const box = { background: c.panel, border: `1px solid ${c.line}`, borderRadius: 16, padding: 24 };
const badge = { padding: '4px 12px', borderRadius: 999, fontSize: 12, fontWeight: 600, whiteSpace: 'nowrap' };
const label = { color: c.muted, fontSize: 12, textTransform: 'uppercase', letterSpacing: 1, margin: 0 };

const niceDate = (d) => (d ? new Date(d).toLocaleDateString('en-US', { month: 'short', day: 'numeric', year: 'numeric', timeZone: 'UTC' }) : 'Date TBC');

export default function MyTickets() {
  const user = getUser();
  const [tickets, setTickets] = useState([]);
  const [error, setError] = useState('');
  const [loading, setLoading] = useState(true);

  async function load() {
    setError('');
    try {
      const res = await fetch(`${API_URL}/my-tickets`, { headers: authHeaders() });
      const json = await res.json();
      if (!res.ok) throw new Error(json.message || 'Could not load tickets');
      setTickets(json.data);
    } catch (err) {
      setError(err.message);
    } finally {
      setLoading(false);
    }
  }

  useEffect(() => { if (user) load(); else setLoading(false); }, []);

  if (!user) {
    return <main className="tix-root" style={{ minHeight: '100vh', background: c.bg, color: c.text, padding: 40 }}>
      <p>Please <Link to="/login" style={{ color: c.lime }}>log in</Link> to see your tickets.</p>
    </main>;
  }

  return (
    <main className="tix-root" style={{ minHeight: '100vh', background: c.bg, color: c.text, padding: 40, fontFamily: 'Hanken Grotesk, sans-serif' }}>
      <h1 style={{ fontFamily: 'Outfit, sans-serif', margin: 0 }}>My Tickets &amp; Digital Passes</h1>
      <p style={{ color: c.muted }}>Present your QR pass at the venue gate for instant check-in.</p>
      <button onClick={load} style={{ ...badge, border: `1px solid ${c.line}`, background: 'transparent', color: c.text, cursor: 'pointer' }}>Refresh</button>
      <Link to="/tickets" style={{ ...badge, marginLeft: 8, background: c.lime, color: c.bg, textDecoration: 'none' }}>Browse events</Link>

      {error && <p style={{ color: c.red }}>{error}</p>}
      {!loading && !error && tickets.length === 0 && <p style={{ color: c.muted }}>You have no tickets yet.</p>}

      {/* Skeleton shimmer cards while the tickets load */}
      {loading && (
        <div style={{ display: 'grid', gridTemplateColumns: 'repeat(auto-fill, minmax(340px, 1fr))', gap: 20, marginTop: 24 }}>
          {[1, 2, 3].map((n) => (
            <div key={n} style={box}>
              <div className="anim-shimmer" style={{ height: 22, width: 80, marginBottom: 14 }} />
              <div className="anim-shimmer" style={{ height: 26, width: '70%', marginBottom: 10 }} />
              <div className="anim-shimmer" style={{ height: 16, width: '90%', marginBottom: 20 }} />
              <div className="anim-shimmer" style={{ height: 224, borderRadius: 12 }} />
            </div>
          ))}
        </div>
      )}

      <div className="anim-stagger" style={{ display: 'grid', gridTemplateColumns: 'repeat(auto-fill, minmax(340px, 1fr))', gap: 20, marginTop: 24 }}>
        {tickets.map((t) => (
          <article key={t._id} className="tix-card" style={box}>
            <span style={{ ...badge, background: c.purple, color: '#fff' }}>{t.tier?.name || 'Ticket'}</span>
            <h2 style={{ fontFamily: 'Outfit, sans-serif', margin: '12px 0 4px' }}>{t.event?.title || 'Event'}</h2>
            <p style={{ color: c.muted, margin: 0 }}>
              {t.event?.venueId?.name || 'Venue TBC'} · {niceDate(t.event?.date)} · {t.event?.startTime ? `${t.event.startTime}–${t.event.endTime}` : 'Time TBC'}
            </p>

            <div style={{ display: 'flex', gap: 24, margin: '16px 0' }}>
              <div><p style={label}>Pass ID</p><b>{t.code}</b></div>
              <div><p style={label}>Holder</p><b>{t.holderName}</b></div>
              <div><p style={label}>Status</p>
                {t.checkedInAt
                  ? <span style={{ ...badge, background: c.lime, color: c.bg }}>Checked in</span>
                  : <span style={{ ...badge, border: `1px solid ${c.lilac}`, color: c.lilac }}>Ready</span>}
              </div>
            </div>

            <div style={{ background: '#fff', borderRadius: 12, padding: 12, textAlign: 'center' }}>
              <img src={t.qrImage} alt={`QR code for ticket ${t.code}`} width="200" height="200" />
              <p style={{ color: '#15121B', margin: '4px 0 0', fontSize: 12, letterSpacing: 1 }}>SCAN AT GATE · {t.code}</p>
            </div>
            <a href={t.qrImage} download={`ticket-${t.code}.png`} style={{ display: 'inline-block', marginTop: 12, color: c.lime }}>Download QR</a>
          </article>
        ))}
      </div>
    </main>
  );
}