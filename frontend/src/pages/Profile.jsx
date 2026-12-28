import React, { useEffect, useState } from 'react';
import { API_URL, authHeaders, getUser } from '../auth.js';

const input = { width: '100%', padding: '12px 14px', borderRadius: 10, border: '1px solid #4A4455', background: '#15121B', color: '#E8DFEE' };
const label = { display: 'grid', gap: 6, color: '#CCC3D8', fontSize: 14 };
const card = { background: '#1d1a22', border: '1px solid #4a4455', borderRadius: 16, padding: 24, display: 'grid', gap: 16 };

export default function Profile() {
  const [loading, setLoading] = useState(true);
  const [saving, setSaving] = useState(false);
  const [error, setError] = useState('');
  const [okMsg, setOkMsg] = useState('');
  const [form, setForm] = useState({ name: '', email: '', phone: '', role: '', artistType: '', currentPassword: '', newPassword: '' });

  useEffect(() => {
    (async () => {
      try {
        const res = await fetch(`${API_URL}/auth/me`, { headers: authHeaders() });
        const body = await res.json().catch(() => ({}));
        if (!res.ok || body.success === false) throw new Error(body.message || 'Could not load profile');
        const u = body.data || {};
        setForm((p) => ({ ...p, name: u.name || '', email: u.email || '', phone: u.phone || '', role: u.role || '', artistType: u.artistType || 'Singer' }));
        localStorage.setItem('user', JSON.stringify(u));
        window.dispatchEvent(new Event('auth-changed'));
      } catch (err) {
        setError(err.message);
      } finally {
        setLoading(false);
      }
    })();
  }, []);

  function set(k, v) { setForm((p) => ({ ...p, [k]: v })); }

  async function save(e) {
    e.preventDefault();
    setSaving(true); setError(''); setOkMsg('');
    try {
      const payload = { name: form.name, phone: form.phone };
      if (form.role === 'artist') payload.artistType = form.artistType;
      if (form.newPassword) { payload.currentPassword = form.currentPassword; payload.newPassword = form.newPassword; }
      const res = await fetch(`${API_URL}/auth/me`, {
        method: 'PATCH',
        headers: authHeaders({ 'Content-Type': 'application/json' }),
        body: JSON.stringify(payload)
      });
      const body = await res.json().catch(() => ({}));
      if (!res.ok || body.success === false) throw new Error(body.message || 'Could not update profile');
      localStorage.setItem('user', JSON.stringify(body.data));
      window.dispatchEvent(new Event('auth-changed'));
      setForm((p) => ({ ...p, currentPassword: '', newPassword: '', name: body.data?.name || p.name, phone: body.data?.phone || '', artistType: body.data?.artistType || p.artistType }));
      setOkMsg('Profile saved.');
    } catch (err) {
      setError(err.message);
    } finally {
      setSaving(false);
    }
  }

  const roleLabel = form.role === 'member' ? 'General User' : form.role === 'artist' ? 'Artist' : form.role === 'hotel_admin' ? 'Hotel Admin' : form.role;

  return (
    <div style={{ padding: 32, color: '#E8DFEE', maxWidth: 900 }}>
      <p style={{ margin: 0, color: '#CCC3D8', fontSize: 13 }}>Account</p>
      <h1 style={{ margin: '8px 0 6px', fontSize: 40, fontFamily: 'Outfit, sans-serif' }}>Account Settings</h1>
      <p style={{ marginTop: 0, color: '#CCC3D8' }}>View and update your profile details.</p>

      {loading ? <p style={{ color: '#CCC3D8' }}>Loading profile...</p> : (
        <form onSubmit={save} style={{ display: 'grid', gap: 18 }}>
          {error ? <p style={{ color: '#ffb4ab', margin: 0 }}>{error}</p> : null}
          {okMsg ? <p style={{ color: '#c5fe32', margin: 0 }}>{okMsg}</p> : null}

          <div style={card}>
            <h3 style={{ margin: 0, fontSize: 20, fontFamily: 'Outfit, sans-serif' }}>Profile Details</h3>
            <div style={{ display: 'grid', gridTemplateColumns: 'repeat(auto-fit,minmax(240px,1fr))', gap: 16 }}>
              <label style={label}>Full Name
                <input style={input} value={form.name} onChange={(e) => set('name', e.target.value)} required />
              </label>
              <label style={label}>Email
                <input style={{ ...input, opacity: 0.75 }} value={form.email} disabled />
              </label>
              <label style={label}>Phone
                <input style={input} value={form.phone} onChange={(e) => set('phone', e.target.value)} placeholder="Phone number" />
              </label>
              <label style={label}>Account Type
                <input style={{ ...input, opacity: 0.75 }} value={roleLabel} disabled />
              </label>
              {form.role === 'artist' ? (
                <label style={label}>Artist Type
                  <select style={input} value={form.artistType} onChange={(e) => set('artistType', e.target.value)}>
                    {['Singer','Band','Dancer','DJ','Musician','Other'].map((t) => <option key={t} value={t}>{t}</option>)}
                  </select>
                </label>
              ) : null}
            </div>
          </div>

          <div style={card}>
            <h3 style={{ margin: 0, fontSize: 20, fontFamily: 'Outfit, sans-serif' }}>Change Password</h3>
            <p style={{ margin: 0, color: '#CCC3D8', fontSize: 13 }}>Leave blank to keep your current password.</p>
            <div style={{ display: 'grid', gridTemplateColumns: 'repeat(auto-fit,minmax(240px,1fr))', gap: 16 }}>
              <label style={label}>Current Password
                <input style={input} type="password" value={form.currentPassword} onChange={(e) => set('currentPassword', e.target.value)} placeholder="Current password" />
              </label>
              <label style={label}>New Password
                <input style={input} type="password" value={form.newPassword} onChange={(e) => set('newPassword', e.target.value)} placeholder="New password (min 6 chars)" />
              </label>
            </div>
          </div>

          <div style={{ display: 'flex', justifyContent: 'flex-end' }}>
            <button type="submit" disabled={saving} style={{ padding: '12px 22px', borderRadius: 999, border: 0, background: '#C5FE32', color: '#263500', fontWeight: 700, cursor: 'pointer' }}>{saving ? 'Saving...' : 'Save Changes'}</button>
          </div>
        </form>
      )}
    </div>
  );
}
