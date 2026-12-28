import React, { useState } from 'react';
import { useNavigate } from 'react-router-dom';
import { API_URL, authHeaders } from '../auth.js';

const input = { width: '100%', padding: '12px 14px', borderRadius: 10, border: '1px solid #4A4455', background: '#15121B', color: '#E8DFEE' };
const label = { display: 'grid', gap: 6, color: '#CCC3D8', fontSize: 14 };

export default function CreateEvent() {
  const navigate = useNavigate();
  const [form, setForm] = useState({
    title: '',
    description: '',
    category: 'Corporate',
    date: '',
    startTime: '',
    endTime: '',
    guestCount: ''
  });
  const [saving, setSaving] = useState(false);
  const [error, setError] = useState('');

  function set(k, v) { setForm((p) => ({ ...p, [k]: v })); }

  async function submit(e) {
    e.preventDefault();
    setSaving(true);
    setError('');
    try {
      const payload = {
        title: form.title,
        description: form.description,
        category: form.category,
        date: form.date || null,
        startTime: form.startTime,
        endTime: form.endTime,
        guestCount: form.guestCount ? Number(form.guestCount) : null
      };
      const res = await fetch(`${API_URL}/events`, {
        method: 'POST',
        headers: authHeaders({ 'Content-Type': 'application/json' }),
        body: JSON.stringify(payload)
      });
      const body = await res.json().catch(() => ({}));
      if (!res.ok || body.success === false) throw new Error(body.message || 'Could not create event');
      const id = body.data?._id || body.data?.id;
      navigate(id ? `/events/${id}/console` : '/');
    } catch (err) {
      setError(err.message);
    } finally {
      setSaving(false);
    }
  }

  return (
    <div style={{ padding: 32, color: '#E8DFEE', maxWidth: 900 }}>
      <p style={{ margin: 0, color: '#CCC3D8', fontSize: 13 }}>Workspace / Event Wizard</p>
      <h1 style={{ margin: '8px 0 6px', fontSize: 40, fontFamily: 'Outfit, sans-serif' }}>Create New Event</h1>
      <p style={{ marginTop: 0, color: '#CCC3D8' }}>Add event details to start planning.</p>

      {error ? <p style={{ color: '#ffb4ab' }}>{error}</p> : null}

      <form onSubmit={submit} style={{ display: 'grid', gap: 16, background: '#1D1A22', border: '1px solid #4A4455', borderRadius: 16, padding: 24 }}>
        <label style={label}>Event Title *
          <input style={input} value={form.title} onChange={(e) => set('title', e.target.value)} placeholder="e.g. New Year Gala 2027" required />
        </label>
        <label style={label}>Description
          <textarea style={{ ...input, minHeight: 100 }} value={form.description} onChange={(e) => set('description', e.target.value)} placeholder="Event description" />
        </label>
        <div style={{ display: 'grid', gridTemplateColumns: 'repeat(auto-fit,minmax(220px,1fr))', gap: 16 }}>
          <label style={label}>Category
            <select style={input} value={form.category} onChange={(e) => set('category', e.target.value)}>
              {['Corporate','Wedding','Concert','Birthday','Conference','Exhibition','Other'].map((c) => <option key={c} value={c}>{c}</option>)}
            </select>
          </label>
          <label style={label}>Date
            <input style={input} type="date" value={form.date} onChange={(e) => set('date', e.target.value)} />
          </label>
          <label style={label}>Guest Count
            <input style={input} type="number" min="1" value={form.guestCount} onChange={(e) => set('guestCount', e.target.value)} placeholder="150" />
          </label>
        </div>
        <div style={{ display: 'grid', gridTemplateColumns: 'repeat(auto-fit,minmax(220px,1fr))', gap: 16 }}>
          <label style={label}>Start Time
            <input style={input} type="time" value={form.startTime} onChange={(e) => set('startTime', e.target.value)} />
          </label>
          <label style={label}>End Time
            <input style={input} type="time" value={form.endTime} onChange={(e) => set('endTime', e.target.value)} />
          </label>
        </div>
        <div style={{ display: 'flex', gap: 12, justifyContent: 'flex-end' }}>
          <button type="button" onClick={() => navigate('/')} style={{ padding: '10px 18px', borderRadius: 999, border: '1px solid #4A4455', background: 'transparent', color: '#E8DFEE', cursor: 'pointer' }}>Cancel</button>
          <button type="submit" disabled={saving} style={{ padding: '10px 20px', borderRadius: 999, border: 0, background: '#C5FE32', color: '#263500', fontWeight: 700, cursor: 'pointer' }}>{saving ? 'Creating...' : 'Create Event'}</button>
        </div>
      </form>
    </div>
  );
}
