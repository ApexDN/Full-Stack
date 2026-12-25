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
    e.preventDefault(); setError(''); setMessage('');
    if (password !== confirm) return setError('Passwords do not match');
    if (!token) return setError('Reset link is missing or invalid. Request a new one.');
    setLoading(true);
    try {
      const res = await fetch(`${API_URL}/auth/reset-password`, {
        method: 'POST', headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ email: email.trim().toLowerCase(), token, password })
      });
      const body = await res.json().catch(() => ({}));
      if (!res.ok || body.success === false) throw new Error(body.message || 'Reset failed');
      setMessage(body.message || 'Password reset successful. You can now log in.');
      setPassword(''); setConfirm('');
      setTimeout(() => navigate('/login'), 1200);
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
              <h1 data-design-text-token="headline-lg" className="font-headline text-headline-lg text-dark-on-surface">Choose a new password</h1>
              <p data-design-text-token="body-md" className="font-body text-body-md text-dark-on-surface-variant">Set a new password for your account.</p>
            </div>
            {error ? <p role="alert" className="text-body-sm text-dark-error" style={{ margin: 0 }}>{error}</p> : null}
            {message ? <p role="status" className="text-body-sm text-dark-secondary" style={{ margin: 0 }}>{message}</p> : null}
            <form className="flex flex-col gap-4" onSubmit={submit}>
              <label className="flex flex-col gap-1.5">
                <span data-design-text-token="label-md" className="font-body text-label-md text-dark-on-surface">Email Address</span>
                <input type="email" value={email} onChange={(e) => setEmail(e.target.value)} placeholder="you@company.com" className="w-full px-3.5 py-2.5 rounded bg-dark-surface-container-lowest border border-dark-outline-variant text-body-md text-dark-on-surface placeholder:text-dark-on-surface-variant focus:outline-none focus:border-dark-primary focus:ring-1 focus:ring-dark-primary" style={{ borderStyle: 'solid', borderWidth: 1 }} required />
              </label>
              <label className="flex flex-col gap-1.5">
                <div className="flex items-center justify-between">
                  <span data-design-text-token="label-md" className="font-body text-label-md text-dark-on-surface">New password</span>
                  <button type="button" onClick={() => setShowPassword((v) => !v)} className="text-label-sm text-dark-primary hover:underline bg-transparent border-0 cursor-pointer p-0">{showPassword ? 'Hide' : 'Show'}</button>
                </div>
                <input type={showPassword ? 'text' : 'password'} value={password} onChange={(e) => setPassword(e.target.value)} placeholder="Minimum 6 characters" className="w-full px-3.5 py-2.5 rounded bg-dark-surface-container-lowest border border-dark-outline-variant text-body-md text-dark-on-surface placeholder:text-dark-on-surface-variant focus:outline-none focus:border-dark-primary focus:ring-1 focus:ring-dark-primary" style={{ borderStyle: 'solid', borderWidth: 1 }} required minLength={6} />
              </label>
              <label className="flex flex-col gap-1.5">
                <span data-design-text-token="label-md" className="font-body text-label-md text-dark-on-surface">Confirm password</span>
                <input type={showPassword ? 'text' : 'password'} value={confirm} onChange={(e) => setConfirm(e.target.value)} placeholder="Re-enter password" className="w-full px-3.5 py-2.5 rounded bg-dark-surface-container-lowest border border-dark-outline-variant text-body-md text-dark-on-surface placeholder:text-dark-on-surface-variant focus:outline-none focus:border-dark-primary focus:ring-1 focus:ring-dark-primary" style={{ borderStyle: 'solid', borderWidth: 1 }} required minLength={6} />
              </label>
              <button type="submit" disabled={loading} className="w-full mt-2 inline-flex items-center justify-center gap-2 px-5 py-3 rounded-full ems-btn-primary text-dark-on-secondary cursor-pointer border-0 disabled:opacity-60">
                <span data-design-text-token="label-lg" className="font-body text-label-lg">{loading ? 'Saving…' : 'Set new password'}</span>
              </button>
            </form>
            <p className="text-body-sm text-dark-on-surface-variant" style={{ margin: 0 }}>Need a new link? <Link to="/forgot-password" className="text-dark-primary hover:underline">Request reset</Link></p>
          </div>
        </main>
        <footer className="text-center text-body-sm text-dark-on-surface-variant">© 2026 Marquee Event Systems · Secure Role-Based Access</footer>
      </div>
    </div>
  );
}
