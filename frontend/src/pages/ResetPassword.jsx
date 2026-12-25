import React, { useState } from 'react';
import { Link, useNavigate, useSearchParams } from 'react-router-dom';
import { API_URL } from '../auth.js';

export default function ResetPassword() {
  const navigate = useNavigate();
  const [search] = useSearchParams();
  const [email, setEmail] = useState(search.get('email') || '');
  const [token] = useState(search.get('token') || '');
  const [password, setPassword] = useState('');
  const [confirm, setConfirm] = useState('');
  const [showPassword, setShowPassword] = useState(false);
  const [message, setMessage] = useState('');
  const [error, setError] = useState('');
  const [loading, setLoading] = useState(false);

  async function submit(e) {
    e.preventDefault();
    setError('');
    setMessage('');
    if (password !== confirm) return setError('Passwords do not match');
    if (!token) return setError('Reset link is missing or invalid. Request a new one.');
    setLoading(true);
    try {
      const res = await fetch(`${API_URL}/auth/reset-password`, {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ email: email.trim().toLowerCase(), token, password })
      });
      const body = await res.json().catch(() => ({}));
      if (!res.ok || body.success === false) throw new Error(body.message || 'Reset failed');
      setMessage(body.message || 'Password reset successful. You can now log in.');
      setPassword('');
      setConfirm('');
      setTimeout(() => navigate('/login'), 1200);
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
            <img src="/stitch/login/logo.png" alt="Marquee Logo" />
            <span>Marquee</span>
          </Link>
          <Link className="stitch-create-link" to="/login">Back to login</Link>
        </header>

        <div className="stitch-login-main">
          <section className="stitch-auth-card" style={{ maxWidth: 760, gridTemplateColumns: '1fr' }}>
            <div className="stitch-form-panel">
              <div>
                <h1>Choose a new password</h1>
                <p className="sub">Set a new password for your account.</p>
              </div>

              <form className="stitch-form" onSubmit={submit}>
                {error ? <p className="stitch-error" role="alert">{error}</p> : null}
                {message ? <p style={{ margin: 0, color: '#c5fe32' }} role="status">{message}</p> : null}

                <div className="stitch-field">
                  <span className="stitch-field-label">Email</span>
                  <div className="stitch-input-wrap">
                    <span className="icon material-symbols-outlined" aria-hidden="true">mail</span>
                    <input className="stitch-input" type="email" value={email} onChange={(e) => setEmail(e.target.value)} placeholder="you@company.com" aria-label="Email" required />
                  </div>
                </div>

                <div className="stitch-field">
                  <span className="stitch-field-label">New password</span>
                  <div className="stitch-input-wrap">
                    <input id="reset-password" className="stitch-input no-icon" type={showPassword ? 'text' : 'password'} value={password} onChange={(e) => setPassword(e.target.value)} placeholder="Minimum 6 characters" aria-label="New password" required minLength={6} />
                    <button type="button" className="stitch-eye" aria-label="Toggle password visibility" onClick={() => setShowPassword((v) => !v)}>
                      <span className="material-symbols-outlined">{showPassword ? 'visibility_off' : 'visibility'}</span>
                    </button>
                  </div>
                </div>

                <div className="stitch-field">
                  <span className="stitch-field-label">Confirm password</span>
                  <div className="stitch-input-wrap">
                    <input className="stitch-input no-icon" type={showPassword ? 'text' : 'password'} value={confirm} onChange={(e) => setConfirm(e.target.value)} placeholder="Re-enter password" aria-label="Confirm password" required minLength={6} />
                  </div>
                </div>

                <button className="stitch-btn-primary" type="submit" disabled={loading}>
                  {loading ? 'Saving…' : 'Set new password'}
                </button>
              </form>

              <p className="stitch-bottom-link">Need a new link? <Link to="/forgot-password">Request reset</Link></p>
            </div>
          </section>
        </div>
        <footer className="stitch-footer">© 2026 Marquee Event Systems · Secure Role-Based Access</footer>
      </div>
    </main>
  );
}
