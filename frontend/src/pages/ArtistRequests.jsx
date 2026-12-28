import React, { useEffect, useState } from 'react';
import { API_URL, authHeaders, getUser } from '../auth.js';

const box = { background: '#1d1a22', border: '1px solid #4a4455', borderRadius: 14, padding: 18 };

export default function ArtistRequests() {
  const user = getUser();
  const [items, setItems] = useState([]);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState('');
  const [busy, setBusy] = useState('');

  async function load() {
    setLoading(true);
    setError('');
    try {
      const res = await fetch(`${API_URL}/bookings/mine`, { headers: authHeaders() });
      const body = await res.json().catch(() => ({}));
      if (!res.ok || body.success === false) throw new Error(body.message || 'Could not load requests');
      setItems(Array.isArray(body.data) ? body.data : []);
    } catch (err) {
      setError(err.message);
      setItems([]);
    } finally {
      setLoading(false);
    }
  }

  useEffect(() => { load(); }, []);

  async function act(id, action) {
    setBusy(id + action);
    setError('');
    try {
      const res = await fetch(`${API_URL}/bookings/mine/${id}/${action}`, { method: 'PATCH', headers: authHeaders() });
      const body = await res.json().catch(() => ({}));
      if (!res.ok || body.success === false) throw new Error(body.message || 'Action failed');
      await load();
    } catch (err) {
      setError(err.message);
    } finally {
      setBusy('');
    }
  }

  return (
    <div style={{ padding: 32, color: '#e8dfee', maxWidth: 1100 }}>
      <p style={{ margin: 0, color: '#ccc3d8', fontSize: 13 }}>Artist Workspace</p>
      <h1 style={{ margin: '8px 0 6px', fontSize: 40, fontFamily: 'Outfit, sans-serif' }}>My Booking Requests</h1>
      <p style={{ marginTop: 0, color: '#ccc3d8' }}>Event planners send booking requests here. Accept or decline them.</p>
      {user?.role !== 'artist' && user?.role !== 'platform_admin' ? <p style={{ color: '#ffb4ab' }}>This page is for artist accounts.</p> : null}
      {error ? <p style={{ color: '#ffb4ab' }}>{error}</p> : null}
      {loading ? <p style={{ color: '#ccc3d8' }}>Loading requests...</p> : null}
      {!loading && items.length === 0 ? <div style={box}><p style={{ margin: 0, color: '#ccc3d8' }}>No booking requests yet.</p></div> : null}
      <div style={{ display: 'grid', gap: 14 }}>
        {items.map((b) => {
          const event = b.eventId && typeof b.eventId === 'object' ? b.eventId : null;
          const pending = b.status === 'Pending';
          return (
            <div key={b._id} style={box}>
              <div style={{ display: 'flex', justifyContent: 'space-between', gap: 16, flexWrap: 'wrap' }}>
                <div>
                  <p style={{ margin: 0, color: '#c5fe32', fontSize: 12, fontWeight: 700, textTransform: 'uppercase' }}>{b.status}</p>
                  <h3 style={{ margin: '6px 0 4px', fontSize: 22, fontFamily: 'Outfit, sans-serif' }}>{event?.title || 'Event booking'}</h3>
                  <p style={{ margin: 0, color: '#ccc3d8' }}>{b.performerName || 'Performer'} · {b.date ? new Date(b.date).toLocaleDateString() : ''} {b.startTime || ''} · {b.durationMin || 0} min</p>
                  {b.notes ? <p style={{ margin: '8px 0 0', color: '#ccc3d8' }}>Notes: {b.notes}</p> : null}
                </div>
                <div style={{ display: 'flex', gap: 10, alignItems: 'start' }}>
                  {pending ? (
                    <>
                      <button disabled={busy === b._id + 'confirm'} onClick={() => act(b._id, 'confirm')} style={{ padding: '10px 16px', borderRadius: 999, border: 0, background: '#c5fe32', color: '#263500', fontWeight: 700, cursor: 'pointer' }}>{busy === b._id + 'confirm' ? 'Accepting...' : 'Accept'}</button>
                      <button disabled={busy === b._id + 'cancel'} onClick={() => act(b._id, 'cancel')} style={{ padding: '10px 16px', borderRadius: 999, border: '1px solid #ffb4ab', background: 'transparent', color: '#ffb4ab', fontWeight: 700, cursor: 'pointer' }}>{busy === b._id + 'cancel' ? 'Declining...' : 'Decline'}</button>
                    </>
                  ) : null}
                </div>
              </div>
            </div>
          );
        })}
      </div>
    </div>
  );
}
