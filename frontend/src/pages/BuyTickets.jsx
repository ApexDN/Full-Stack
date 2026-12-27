import React, { useEffect, useState } from 'react';
import { Link, useParams } from 'react-router-dom';
import { c } from './Finance.jsx';
import { API_URL, authHeaders, getUser } from '../auth.js';
import './tickets.css';

const box = { background: c.panel, border: `1px solid ${c.line}`, borderRadius: 16, padding: 24 };
const input = { padding: 10, border: `1px solid ${c.line}`, borderRadius: 8, background: c.bg, color: c.text, width: '100%', boxSizing: 'border-box' };
const primary = { padding: '12px 24px', border: 0, borderRadius: 999, background: '#D4FC62', color: '#1E2A00', fontWeight: 600, cursor: 'pointer' };
const money = (n) => 'Rs. ' + Number(n || 0).toLocaleString();

// call the API and return json.data
async function api(path, options = {}) {
  const res = await fetch(`${API_URL}${path}`, options);
  const json = await res.json().catch(() => ({}));
  if (!res.ok) throw new Error(json.message || 'Request failed');
  return json.data;
}

export default function BuyTickets() {
  const { eventId: routeId } = useParams();
  const user = getUser();
  const [events, setEvents] = useState([]);
  const [eventId, setEventId] = useState(routeId || '');
  const [tiers, setTiers] = useState([]);
  const [tierId, setTierId] = useState('');
  const [form, setForm] = useState({ quantity: 1, promoCode: '', name: user?.name || '', email: user?.email || '', mealPreference: 'standard' });
  const [result, setResult] = useState(null);
  const [error, setError] = useState('');
  const [busy, setBusy] = useState(false);

  // 1. Published events for the dropdown
  useEffect(() => {
    api('/events/public').then(setEvents).catch((err) => setError(err.message));
  }, []);

  // 2. When an event is picked, load its ticket tiers
  useEffect(() => {
    setTiers([]); setTierId(''); setResult(null);
    if (eventId) api(`/events/${eventId}/ticket-tiers`).then(setTiers).catch((err) => setError(err.message));
  }, [eventId]);

  const tier = tiers.find((t) => t._id === tierId);
  const estimate = tier ? (tier.isFree ? 0 : tier.price) * Number(form.quantity || 0) : 0;
  const set = (field) => (e) => setForm({ ...form, [field]: e.target.value });

  // 3. Checkout
  async function buy(e) {
    e.preventDefault();
    setError(''); setBusy(true);
    try {
      const data = await api('/orders/checkout', {
        method: 'POST',
        headers: authHeaders({ 'Content-Type': 'application/json' }),
        body: JSON.stringify({
          eventId, tierId,
          quantity: Number(form.quantity),
          promoCode: form.promoCode || undefined,
          mealPreference: form.mealPreference,
          attendee: { name: form.name, email: form.email }
        })
      });
      setResult(data);
      setTiers(await api(`/events/${eventId}/ticket-tiers`));
    } catch (err) {
      setError(err.message);
    } finally {
      setBusy(false);
    }
  }

  return (
    <main className="tix-root" style={{ minHeight: '100vh', background: c.bg, color: c.text, padding: 40, fontFamily: 'Hanken Grotesk, sans-serif' }}>
      <h1 style={{ fontFamily: 'Outfit, sans-serif', margin: 0 }}>Buy Tickets</h1>
      <p style={{ color: c.muted }}>Pick an event, choose a ticket tier and check out. Your QR passes appear in <Link to="/my-tickets" style={{ color: c.lime }}>My Tickets</Link>.</p>

      <div style={{ ...box, maxWidth: 760 }}>
        <label>Event
          <select value={eventId} onChange={(e) => setEventId(e.target.value)} style={{ ...input, marginTop: 6 }}>
            <option value="">— Select a published event —</option>
            {events.map((ev) => <option key={ev._id} value={ev._id}>{ev.title}{ev.venueId?.name ? ` · ${ev.venueId.name}` : ''}</option>)}
          </select>
        </label>

        {eventId && tiers.length === 0 && <p style={{ color: c.muted }}>No tickets on sale for this event yet.</p>}

        <div className="anim-stagger" style={{ display: 'grid', gap: 12, margin: '16px 0' }}>
          {tiers.map((t) => {
            const left = t.quantity - t.sold;
            const chosen = t._id === tierId;
            return (
              <button key={t._id} className="tix-card" type="button" disabled={left === 0} onClick={() => setTierId(t._id)}
                style={{ ...box, padding: 16, textAlign: 'left', cursor: left ? 'pointer' : 'not-allowed', color: c.text, opacity: left ? 1 : 0.5, borderColor: chosen ? c.lime : c.line }}>
                <b style={{ fontSize: 18 }}>{t.name}</b> — {t.isFree ? 'Free' : money(t.price)}
                <span style={{ float: 'right', color: left ? c.muted : c.red }}>{left ? `${left} left` : 'Sold out'}</span>
                {t.description && <p style={{ color: c.muted, margin: '6px 0 0' }}>{t.description}</p>}
              </button>
            );
          })}
        </div>

        {tier && !user && <p>Please <Link to="/login" style={{ color: c.lime }}>log in</Link> to buy tickets.</p>}

        {tier && user && (
          <form onSubmit={buy} style={{ display: 'grid', gridTemplateColumns: '1fr 1fr', gap: 12 }}>
            <label>Quantity (1–10)<input type="number" min="1" max="10" required value={form.quantity} onChange={set('quantity')} style={input} /></label>
            <label>Promo code<input value={form.promoCode} onChange={set('promoCode')} placeholder="Optional" style={input} /></label>
            <label>Attendee name<input required value={form.name} onChange={set('name')} style={input} /></label>
            <label>Attendee email<input type="email" required value={form.email} onChange={set('email')} style={input} /></label>
            <label>Meal preference
              <select value={form.mealPreference} onChange={set('mealPreference')} style={input}>
                {['standard', 'vegetarian', 'vegan', 'halal', 'none'].map((m) => <option key={m} value={m}>{m}</option>)}
              </select>
            </label>
            <div style={{ alignSelf: 'end' }}>
              <p style={{ margin: '0 0 8px', color: c.muted }}>Estimate: <b style={{ color: c.text }}>{money(estimate)}</b> (promo applied at checkout)</p>
              <button type="submit" disabled={busy} style={primary}>{busy ? 'Processing…' : 'Pay (test mode)'}</button>
            </div>
          </form>
        )}

        {error && <p style={{ color: c.red }}>{error}</p>}

        {result && (
          <div style={{ ...box, marginTop: 16, borderColor: c.lime }}>
            <h2 style={{ fontFamily: 'Outfit, sans-serif', margin: 0, color: c.lime }}>Payment successful 🎉</h2>
            <p>Paid <b>{money(result.order.total)}</b>{result.order.discountPercent ? ` (${result.order.discountPercent}% off with ${result.order.promoCode})` : ''} · Ref {result.order.payment.reference}</p>
            <p>Ticket codes: {result.tickets.map((t) => t.code).join(', ')}</p>
            <Link to="/my-tickets" style={{ ...primary, display: 'inline-block', textDecoration: 'none' }}>View my QR passes</Link>
          </div>
        )}
      </div>
    </main>
  );
}