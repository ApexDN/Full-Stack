import React, { useState } from 'react';
import { Link } from 'react-router-dom';
import { API_URL } from '../auth.js';

export default function ForgotPassword() {
  const [email, setEmail] = useState('');
  const [message, setMessage] = useState('');
  const [error, setError] = useState('');
  const [loading, setLoading] = useState(false);

  async function submit(e) {
    e.preventDefault();
    setLoading(true);
    setError('');
    setMessage('');
    try {
      const res = await fetch(`${API_URL}/auth/forgot-password`, {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ email: email.trim().toLowerCase() })
      });
      const body = await res.json().catch(() => ({}));
      if (!res.ok || body.success === false) throw new Error(body.message || 'Request failed');
      setMessage(body.message || 'If that email is registered, a password reset link has been sent.');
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
                <h1>Reset your password</h1>
                <p className="sub">Enter your account email and we’ll send a reset link.</p>
              </div>

              <form className="stitch-form" onSubmit={submit}>
                {error ? <p className="stitch-error" role="alert">{error}</p> : null}
                {message ? <p style={{ margin: 0, color: '#c5fe32' }} role="status">{message}</p> : null}

                <div className="stitch-field">
                  <span className="stitch-field-label">Email</span>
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

                <button className="stitch-btn-primary" type="submit" disabled={loading}>
                  {loading ? 'Sending…' : 'Send reset link'}
                </button>
              </form>

              <p className="stitch-bottom-link">Remembered it? <Link to="/login">Sign in</Link></p>
            </div>
          </section>
        </div>
        <footer className="stitch-footer">© 2026 Marquee Event Systems · Secure Role-Based Access</footer>
      </div>
    </main>
  );
}
