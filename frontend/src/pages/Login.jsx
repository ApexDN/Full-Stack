import React, { useState } from 'react';
import { Link, useNavigate } from 'react-router-dom';
import { API_URL } from '../auth.js';

function storedUser() {
  try {
    return JSON.parse(localStorage.getItem('user') || 'null');
  } catch {
    return null;
  }
}

const DEMO_ROLES = [
  { label: 'Organizer', email: 'organizer.demo@eventflow.test', password: 'Demo1234' },
  { label: 'Hotel Admin', email: 'hotel.admin.demo@eventflow.test', password: 'Demo1234' },
  { label: 'Attendee', email: '', password: '' }
];

export default function Login() {
  const navigate = useNavigate();
  const [email, setEmail] = useState('');
  const [password, setPassword] = useState('');
  const [error, setError] = useState('');
  const [loading, setLoading] = useState(false);
  const [showPassword, setShowPassword] = useState(false);
  const [keepSignedIn, setKeepSignedIn] = useState(true);
  const [user, setUser] = useState(storedUser);

  async function doLogin(loginEmail, loginPassword, e) {
    if (e) e.preventDefault();
    setLoading(true);
    setError('');
    try {
      const res = await fetch(`${API_URL}/auth/login`, {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ email: loginEmail.trim().toLowerCase(), password: loginPassword })
      });
      const body = await res.json().catch(() => ({}));
      if (!res.ok || body.success === false) {
        throw new Error(body.message || 'Login failed');
      }
      localStorage.setItem('token', body.data.token);
      localStorage.setItem('user', JSON.stringify(body.data.user));
      window.dispatchEvent(new Event('auth-changed'));
      setUser(body.data.user);
      navigate('/console');
    } catch (err) {
      setError(err.message);
    } finally {
      setLoading(false);
    }
  }

  function submit(e) {
    doLogin(email, password, e);
  }

  function logout() {
    localStorage.removeItem('token');
    localStorage.removeItem('user');
    window.dispatchEvent(new Event('auth-changed'));
    setUser(null);
  }

  if (user) {
    return (
      <main className="stitch-login">
        <div className="stitch-login-inner">
          <header className="stitch-login-top">
            <Link className="stitch-brand" to="/">
              <img src="/stitch/login/logo.png" alt="Marquee Logo" />
              <span>Marquee</span>
            </Link>
          </header>
          <div className="stitch-login-main">
            <section className="stitch-auth-card" style={{ maxWidth: 520, width: '100%' }}>
              <div className="stitch-form-panel" style={{ width: '100%' }}>
                <div>
                  <h1>Logged in</h1>
                  <p className="sub">{user.email} · {user.role}</p>
                </div>
                <div>
                  <button className="stitch-btn-primary" style={{ whiteSpace: 'nowrap' }} type="button" onClick={() => navigate('/console')}>Open Live Stage Console</button>
                  <div style={{ height: 10 }} />
                  <button className="stitch-demo-btn" style={{ width: '100%', padding: '10px 12px' }} type="button" onClick={logout}>Logout</button>
                </div>
              </div>
            </section>
          </div>
          <footer className="stitch-footer">© 2026 Marquee Event Systems · Secure Role-Based Access</footer>
        </div>
      </main>
    );
  }

  return (
    <main className="stitch-login">
      <div className="stitch-login-inner">
        <header className="stitch-login-top">
          <Link className="stitch-brand" to="/">
            <img src="/stitch/login/logo.png" alt="Marquee Logo" />
            <span>Marquee</span>
          </Link>
          <Link className="stitch-create-link" to="/register">Create an account</Link>
        </header>

        <div className="stitch-login-main">
          <section className="stitch-auth-card">
            <div className="stitch-visual">
              <img className="bg" src="/stitch/login/hero.jpg" alt="Grand Meridian Ballroom live stage setup" />
              <div className="shade" />
              <div className="stitch-visual-top">
                <span className="stitch-eyebrow">Welcome Back</span>
                <span className="stitch-badge">Live Stage Ready</span>
              </div>
              <div>
                <h2>Every cue, floor plan, and ticket in sync.</h2>
                <p>Coordinate hotel banquet teams, matched performers, and QR gate check-in from one operational workspace.</p>
                <div className="stitch-stats">
                  <div>
                    <div className="stitch-stat-num" style={{ color: '#d3bbff' }}>420+</div>
                    <div className="stitch-stat-label">Partner Hotel Venues</div>
                  </div>
                  <div>
                    <div className="stitch-stat-num" style={{ color: '#c5fe32' }}>99.4%</div>
                    <div className="stitch-stat-label">On-Time Cue Dispatch</div>
                  </div>
                </div>
              </div>
            </div>

            <div className="stitch-form-panel">
              <div>
                <h1>Sign in to Marquee</h1>
                <p className="sub">Access your organizer console, hotel handoffs, or attendee tickets.</p>
              </div>

              <form onSubmit={submit}>
                {error ? <p className="stitch-error" role="alert">{error}</p> : null}

                <div className="stitch-field">
                  <span className="stitch-field-label">Work or Personal Email</span>
                  <div className="stitch-input-wrap">
                    <span className="icon material-symbols-outlined" aria-hidden="true">mail</span>
                    <input
                      className="stitch-input"
                      type="email"
                      value={email}
                      onChange={(e) => setEmail(e.target.value)}
                      placeholder="you@company.com"
                      aria-label="Email"
                      required
                    />
                  </div>
                </div>

                <div className="stitch-field">
                  <div className="stitch-field-head">
                    <span className="stitch-field-label">Password</span>
                    <a className="stitch-forgot" href="#forgot" onClick={(e) => e.preventDefault()}>Forgot password?</a>
                  </div>
                  <div className="stitch-input-wrap">
                    <input
                      id="login-password"
                      className="stitch-input no-icon"
                      type={showPassword ? 'text' : 'password'}
                      value={password}
                      onChange={(e) => setPassword(e.target.value)}
                      placeholder="••••••••••••"
                      aria-label="Password"
                      required
                    />
                    <button
                      type="button"
                      className="stitch-eye"
                      aria-label="Toggle password visibility"
                      onClick={() => setShowPassword((v) => !v)}
                    >
                      <span className="material-symbols-outlined">{showPassword ? 'visibility_off' : 'visibility'}</span>
                    </button>
                  </div>
                </div>

                <label className="stitch-check">
                  <input type="checkbox" checked={keepSignedIn} onChange={(e) => setKeepSignedIn(e.target.checked)} />
                  <span>Keep me signed in on this workstation</span>
                </label>

                <button className="stitch-btn-primary" type="submit" disabled={loading}>
                  {loading ? 'Signing in…' : 'Sign In to Workspace'}
                </button>
              </form>

              <div className="stitch-demo">
                <span className="stitch-demo-label">Quick Demo Role Switch</span>
                <div className="stitch-demo-row">
                  {DEMO_ROLES.map((role) => (
                    <button
                      key={role.label}
                      type="button"
                      className="stitch-demo-btn"
                      disabled={loading || !role.email}
                      title={role.email ? `Fill ${role.label} demo account` : 'Register as attendee first'}
                      onClick={() => { setEmail(role.email); setPassword(role.password); doLogin(role.email, role.password); }}
                    >
                      {role.label}
                    </button>
                  ))}
                </div>
              </div>
            </div>
          </section>
        </div>

        <footer className="stitch-footer">© 2026 Marquee Event Systems · Secure Role-Based Access</footer>
      </div>
    </main>
  );
}
