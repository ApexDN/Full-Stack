import React, { useState } from 'react';
import { Link, useNavigate } from 'react-router-dom';
import { API_URL } from '../auth.js';

const ROLES = [
  { key: 'attendee', icon: 'confirmation_number', title: 'Attendee', desc: 'Buy tickets & view QR passes', orgLabel: 'City (Optional)', submit: 'Create Attendee Account' },
  { key: 'organizer', icon: 'event_available', title: 'Organizer', desc: 'Plan events, cues & floor plans', orgLabel: 'Organization / Company', submit: 'Create Organizer Account' },
  { key: 'hotel', icon: 'hotel_class', title: 'Hotel Admin', desc: 'Manage halls, menus & handoffs', orgLabel: 'Hotel / Venue Name', submit: 'Create Hotel Admin Account' }
];

export default function Register() {
  const navigate = useNavigate();
  const [name, setName] = useState('');
  const [email, setEmail] = useState('');
  const [password, setPassword] = useState('');
  const [phone, setPhone] = useState('');
  const [org, setOrg] = useState('');
  const [role, setRole] = useState('organizer');
  const [error, setError] = useState('');
  const [loading, setLoading] = useState(false);

  const active = ROLES.find((r) => r.key === role) || ROLES[1];

  async function submit(e) {
    e.preventDefault();
    setLoading(true);
    setError('');
    try {
      // Public self-register always creates an attendee account (backend-enforced).
      // The role selector above sets workspace intent; elevated roles are promoted by an admin.
      const payload = { name: name.trim(), email: email.trim().toLowerCase(), password };
      if (phone.trim()) payload.phone = phone.trim();
      const res = await fetch(`${API_URL}/auth/register`, {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify(payload)
      });
      const body = await res.json().catch(() => ({}));
      if (!res.ok || body.success === false) {
        throw new Error(body.message || 'Register failed');
      }
      localStorage.setItem('token', body.data.token);
      localStorage.setItem('user', JSON.stringify(body.data.user));
      window.dispatchEvent(new Event('auth-changed'));
      navigate('/console');
    } catch (err) {
      setError(err.message);
    } finally {
      setLoading(false);
    }
  }

  return (
    <main className="stitch-login">
      <div className="stitch-login-inner">
        <header className="stitch-login-top">
          <Link className="stitch-brand" to="/">
            <img src="/stitch/register/logo.png" alt="Marquee Logo" />
            <span>Marquee</span>
          </Link>
          <Link className="stitch-create-link" to="/login">Already have an account? Log in</Link>
        </header>

        <div className="stitch-login-main">
          <section className="stitch-auth-card wide">
            <div className="stitch-visual">
              <img className="bg" src="/stitch/register/hero.jpg" alt="Winter Jazz and Culinary Gala live performance" />
              <div className="shade" />
              <div className="stitch-visual-top">
                <span className="stitch-eyebrow">Get Started</span>
                <span className="stitch-badge">3 Role Portals</span>
              </div>
              <div>
                <h2>One workspace for organizers, venues, and guests.</h2>
                <p>Choose your role to unlock 2D floor plan handoffs, smart performer matching, or instant QR passes.</p>
                <div className="stitch-checklist">
                  <div><span className="material-symbols-outlined">check_circle</span><span>2D banquet layouts synced with hotel admins</span></div>
                  <div><span className="material-symbols-outlined">check_circle</span><span>Automated 30-min &amp; 10-min stage cue dispatch</span></div>
                  <div><span className="material-symbols-outlined">check_circle</span><span>Instant QR e-ticketing and post-event P&amp;L</span></div>
                </div>
              </div>
            </div>

            <div className="stitch-form-panel">
              <div>
                <h1>Create your Marquee account</h1>
                <p className="sub">Select your primary role to tailor your workspace and permissions.</p>
              </div>

              <div className="stitch-roles" role="radiogroup" aria-label="Account role">
                {ROLES.map((r) => (
                  <button
                    key={r.key}
                    type="button"
                    className={`stitch-role-btn${role === r.key ? ' selected' : ''}`}
                    aria-checked={role === r.key}
                    role="radio"
                    onClick={() => setRole(r.key)}
                  >
                    <span className="material-symbols-outlined">{r.icon}</span>
                    <span className="stitch-role-title">{r.title}</span>
                    <span className="stitch-role-desc">{r.desc}</span>
                  </button>
                ))}
              </div>

              <form onSubmit={submit}>
                {error ? <p className="stitch-error" role="alert">{error}</p> : null}
                <p className="stitch-role-note">
                  Public registration always starts as an <strong>attendee</strong> account for security.
                  Choose {active.title} above for your workspace intent — a platform admin promotes organizer / hotel_admin roles after signup.
                </p>

                <div className="stitch-form-2col">
                  <div className="stitch-field" style={{ marginBottom: 0 }}>
                    <span className="stitch-field-label">Full Name</span>
                    <input className="stitch-input no-icon" value={name} onChange={(e) => setName(e.target.value)} placeholder="Elena Vance" aria-label="Full name" required />
                  </div>
                  <div className="stitch-field" style={{ marginBottom: 0 }}>
                    <span className="stitch-field-label">{active.orgLabel}</span>
                    <input className="stitch-input no-icon" value={org} onChange={(e) => setOrg(e.target.value)} placeholder={role === 'hotel' ? 'Grand Meridian Hotel' : role === 'attendee' ? 'Colombo' : 'Vance Live Productions'} aria-label={active.orgLabel} />
                  </div>
                </div>

                <div className="stitch-field" style={{ marginTop: 16 }}>
                  <span className="stitch-field-label">Email Address</span>
                  <input className="stitch-input no-icon" type="email" value={email} onChange={(e) => setEmail(e.target.value)} placeholder="elena@vancelive.com" aria-label="Email" required />
                </div>

                <div className="stitch-field">
                  <span className="stitch-field-label">Password</span>
                  <input className="stitch-input no-icon" type="password" value={password} onChange={(e) => setPassword(e.target.value)} placeholder="Minimum 8 characters" aria-label="Password" required />
                </div>

                <div className="stitch-field">
                  <span className="stitch-field-label">Phone (optional)</span>
                  <input className="stitch-input no-icon" value={phone} onChange={(e) => setPhone(e.target.value)} placeholder="+94 7X XXX XXXX" aria-label="Phone" />
                </div>

                <button className="stitch-btn-primary" type="submit" disabled={loading}>
                  {loading ? 'Creating…' : active.submit}
                </button>
              </form>
            </div>
          </section>
        </div>

        <footer className="stitch-footer">© 2026 Marquee Event Systems · Role permissions can be updated by Platform Admin</footer>
      </div>
    </main>
  );
}
