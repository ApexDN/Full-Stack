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
    setLoading(true); setError(''); setMessage('');
    try {
      const res = await fetch(`${API_URL}/auth/forgot-password`, {
        method: 'POST', headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ email: email.trim().toLowerCase() })
      });
      const body = await res.json().catch(() => ({}));
      if (!res.ok || body.success === false) throw new Error(body.message || 'Request failed');
      setMessage(body.message || 'If that email is registered, a password reset link has been sent.');
    } catch (err) { setError(err.message); } finally { setLoading(false); }
  }

  return (
    <div className="stitch-root">
      <div className="min-h-screen flex flex-col justify-between p-6 bg-dark-surface ems-shade-bg text-dark-on-surface font-body antialiased">
        <header className="max-w-7xl w-full mx-auto flex items-center justify-between">
          <Link to="/" className="flex items-center gap-2.5 text-dark-on-surface" style={{ textDecoration: 'none' }}>
            <img src="/stitch/login/logo.png" alt="Marquee Logo" className="w-9 h-9 object-contain" />
            <span data-design-text-token="headline-md" className="font-headline text-headline-md">Marquee</span>
          </Link>
          <Link to="/login" className="text-label-lg text-dark-primary hover:underline" style={{ textDecoration: 'none' }}>Back to login</Link>
        </header>
        <main className="flex-1 flex items-center justify-center py-8">
          <div className="w-full max-w-xl bg-dark-surface-container-low border border-dark-outline-variant rounded-lg p-8 lg:p-10 flex flex-col gap-6">
            <div className="flex flex-col gap-1.5">
              <h1 data-design-text-token="headline-lg" className="font-headline text-headline-lg text-dark-on-surface">Reset your password</h1>
              <p data-design-text-token="body-md" className="font-body text-body-md text-dark-on-surface-variant">Enter your account email and we’ll send a reset link.</p>
            </div>
            {error ? <p role="alert" className="text-body-sm text-dark-error" style={{ margin: 0 }}>{error}</p> : null}
            {message ? <p role="status" className="text-body-sm text-dark-secondary" style={{ margin: 0 }}>{message}</p> : null}
            <form className="flex flex-col gap-4" onSubmit={submit}>
              <label className="flex flex-col gap-1.5">
                <span data-design-text-token="label-md" className="font-body text-label-md text-dark-on-surface">Email Address</span>
                <input type="email" value={email} onChange={(e) => setEmail(e.target.value)} placeholder="you@company.com" className="w-full px-3.5 py-2.5 rounded bg-dark-surface-container-lowest border border-dark-outline-variant text-body-md text-dark-on-surface placeholder:text-dark-on-surface-variant focus:outline-none focus:border-dark-primary focus:ring-1 focus:ring-dark-primary" style={{ borderStyle: 'solid', borderWidth: 1 }} required />
              </label>
              <button type="submit" disabled={loading} className="w-full mt-2 inline-flex items-center justify-center gap-2 px-5 py-3 rounded-full ems-btn-primary text-dark-on-secondary cursor-pointer border-0 disabled:opacity-60">
                <span data-design-text-token="label-lg" className="font-body text-label-lg">{loading ? 'Sending…' : 'Send reset link'}</span>
              </button>
            </form>
            <p className="text-body-sm text-dark-on-surface-variant" style={{ margin: 0 }}>Remembered it? <Link to="/login" className="text-dark-primary hover:underline">Sign in</Link></p>
          </div>
        </main>
        <footer className="text-center text-body-sm text-dark-on-surface-variant">© 2026 Marquee Event Systems · Secure Role-Based Access</footer>
      </div>
    </div>
  );
}
