import React, { useState } from 'react';
import { Link, useNavigate } from 'react-router-dom';
import { API_URL } from '../auth.js';

function storedUser() {
  try { return JSON.parse(localStorage.getItem('user') || 'null'); } catch { return null; }
}

const DEMO_ROLES = [
  { label: 'General User', email: 'organizer.demo@eventflow.test', password: 'Demo1234' },
  { label: 'Hotel Admin', email: 'hotel.admin.demo@eventflow.test', password: 'Demo1234' },
  { label: 'Artist', email: '', password: '' }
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
        body: JSON.stringify({ email: String(loginEmail || '').trim().toLowerCase(), password: loginPassword })
      });
      const body = await res.json().catch(() => ({}));
      if (!res.ok || body.success === false) throw new Error(body.message || 'Login failed');
      localStorage.setItem('token', body.data.token);
      localStorage.setItem('user', JSON.stringify(body.data.user));
      window.dispatchEvent(new Event('auth-changed'));
      setUser(body.data.user);
      const role = body.data.user.role;
      navigate(role === 'hotel_admin' ? '/hotel-admin' : role === 'artist' ? '/performers' : '/console');
    } catch (err) {
      setError(err.message);
    } finally {
      setLoading(false);
    }
  }

  function logout() {
    localStorage.removeItem('token');
    localStorage.removeItem('user');
    window.dispatchEvent(new Event('auth-changed'));
    setUser(null);
  }

  const shell = (content) => (
    <div className="stitch-root">
      <div className="min-h-screen flex flex-col justify-between p-6 bg-dark-surface ems-shade-bg text-dark-on-surface font-body antialiased">
        <header className="max-w-7xl w-full mx-auto flex items-center justify-between">
          <Link to="/" className="flex items-center gap-2.5 text-dark-on-surface" style={{ textDecoration: 'none' }}>
            <img src="/stitch/login/logo.png" alt="Marquee Logo" className="w-9 h-9 object-contain" />
            <span data-design-text-token="headline-md" className="font-headline text-headline-md">Marquee</span>
          </Link>
          {user ? (
            <button type="button" onClick={logout} className="text-label-lg text-dark-primary hover:underline bg-transparent border-0 cursor-pointer">Log out</button>
          ) : (
            <Link to="/register" className="text-label-lg text-dark-primary hover:underline" style={{ textDecoration: 'none' }}>Create an account</Link>
          )}
        </header>
        {content}
        <footer className="text-center text-body-sm text-dark-on-surface-variant">
          © 2026 Marquee Event Systems · Secure Role-Based Access
        </footer>
      </div>
    </div>
  );

  if (user) {
    return shell(
      <main className="flex-1 flex items-center justify-center py-8">
        <div className="w-full max-w-xl bg-dark-surface-container-low border border-dark-outline-variant rounded-lg p-10 flex flex-col gap-6">
          <div className="flex flex-col gap-1.5">
            <h1 data-design-text-token="headline-lg" className="font-headline text-headline-lg text-dark-on-surface">Signed in to Marquee</h1>
            <p data-design-text-token="body-md" className="font-body text-body-md text-dark-on-surface-variant">{user.email} · {user.role}</p>
          </div>
          <button type="button" onClick={() => navigate('/console')} className="w-full inline-flex items-center justify-center gap-2 px-5 py-3 rounded-full ems-btn-primary text-dark-on-secondary cursor-pointer border-0">
            <span data-design-text-token="label-lg" className="font-body text-label-lg">Open Live Stage Console</span>
          </button>
          <button type="button" onClick={logout} className="w-full inline-flex items-center justify-center gap-2 px-5 py-3 rounded-full ems-btn-secondary text-dark-on-surface cursor-pointer">
            <span data-design-text-token="label-lg" className="font-body text-label-lg">Logout</span>
          </button>
        </div>
      </main>
    );
  }

  return shell(
    <main className="flex-1 flex items-center justify-center py-8">
      <div className="w-full max-w-5xl grid grid-cols-1 lg:grid-cols-2 bg-dark-surface-container-low border border-dark-outline-variant rounded-lg overflow-hidden">

        <div className="relative min-h-[420px] lg:min-h-[560px] flex flex-col justify-between p-8 lg:p-10 bg-dark-surface-container-lowest">
          <img src="/stitch/login/hero.jpg" alt="Grand Meridian Ballroom live stage setup" className="absolute inset-0 w-full h-full object-cover opacity-55" />
          <div className="absolute inset-0 bg-gradient-to-t from-dark-surface-container-lowest via-dark-surface-container-lowest/60 to-dark-surface-container-lowest/45"></div>

          <div className="relative z-10 flex items-center justify-between">
            <span data-design-text-token="label-lg" className="font-headline text-label-lg uppercase tracking-widest text-dark-secondary">Welcome Back</span>
            <span data-component-id="badge-status" data-component-type="badge" data-component-variant="status" className="px-3 py-1 rounded-full bg-dark-surface-container-low border border-dark-outline-variant text-dark-primary">
              <span data-design-text-token="label-sm" className="font-body text-label-sm">Live Stage Ready</span>
            </span>
          </div>

          <div className="relative z-10 flex flex-col gap-5">
            <div className="flex flex-col gap-2">
              <h2 data-design-text-token="headline-lg" className="font-headline text-headline-lg text-dark-on-surface text-balance">Every cue, floor plan, and ticket in sync.</h2>
              <p data-design-text-token="body-md" className="font-body text-body-md text-dark-on-surface-variant text-pretty">Join events, create and manage your own, perform as an artist, or run hotel operations from one workspace.</p>
            </div>

            <div className="grid grid-cols-2 gap-4 pt-4 border-t border-dark-outline-variant">
              <div className="flex flex-col gap-0.5">
                <span data-design-text-token="headline-md" className="font-headline text-headline-md text-dark-primary tabular-nums">420+</span>
                <span data-design-text-token="body-sm" className="font-body text-body-sm text-dark-on-surface-variant">Partner Hotel Venues</span>
              </div>
              <div className="flex flex-col gap-0.5">
                <span data-design-text-token="headline-md" className="font-headline text-headline-md text-dark-secondary tabular-nums">99.4%</span>
                <span data-design-text-token="body-sm" className="font-body text-body-sm text-dark-on-surface-variant">On-Time Cue Dispatch</span>
              </div>
            </div>
          </div>
        </div>

        <div className="p-8 lg:p-10 flex flex-col justify-center gap-6">
          <div className="flex flex-col gap-1.5">
            <h1 data-design-text-token="headline-lg" className="font-headline text-headline-lg text-dark-on-surface">Sign in to Marquee</h1>
            <p data-design-text-token="body-md" className="font-body text-body-md text-dark-on-surface-variant">Access your events, artist workspace, or hotel operations.</p>
          </div>

          {error ? <p role="alert" className="text-body-sm text-dark-error" style={{ margin: 0 }}>{error}</p> : null}

          <form className="flex flex-col gap-4" onSubmit={(e) => doLogin(email, password, e)}>
            <label data-component-id="input-field-icon" data-component-type="input-field" data-component-variant="with-icon" className="flex flex-col gap-1.5">
              <span data-design-text-token="label-md" className="font-body text-label-md text-dark-on-surface">Work or Personal Email</span>
              <div className="relative flex items-center">
                <span aria-hidden="true" className="material-symbols-outlined absolute left-3 text-dark-on-surface-variant text-[18px]">mail</span>
                <input type="email" value={email} onChange={(e) => setEmail(e.target.value)} placeholder="you@company.com" className="w-full pl-10 pr-3.5 py-2.5 rounded bg-dark-surface-container-lowest border border-dark-outline-variant text-body-md text-dark-on-surface placeholder:text-dark-on-surface-variant focus:outline-none focus:border-dark-primary focus:ring-1 focus:ring-dark-primary" style={{ borderStyle: 'solid', borderWidth: 1 }} required />
              </div>
            </label>

            <label data-component-id="input-field-text" data-component-type="input-field" data-component-variant="password" className="flex flex-col gap-1.5">
              <div className="flex items-center justify-between">
                <span data-design-text-token="label-md" className="font-body text-label-md text-dark-on-surface">Password</span>
                <Link to="/forgot-password" className="text-label-sm text-dark-primary hover:underline" style={{ textDecoration: 'none' }}>Forgot password?</Link>
              </div>
              <div className="relative flex items-center">
                <input id="login-password" type={showPassword ? 'text' : 'password'} value={password} onChange={(e) => setPassword(e.target.value)} placeholder="••••••••••••" className="w-full pl-3.5 pr-10 py-2.5 rounded bg-dark-surface-container-lowest border border-dark-outline-variant text-body-md text-dark-on-surface focus:outline-none focus:border-dark-primary focus:ring-1 focus:ring-dark-primary" style={{ borderStyle: 'solid', borderWidth: 1 }} required />
                <button type="button" aria-label="Toggle password visibility" onClick={() => setShowPassword((v) => !v)} className="absolute right-3 text-dark-on-surface-variant hover:text-dark-on-surface cursor-pointer bg-transparent border-0 p-0">
                  <span className="material-symbols-outlined text-[18px]">{showPassword ? 'visibility_off' : 'visibility'}</span>
                </button>
              </div>
            </label>

            <label className="flex items-center gap-2.5 cursor-pointer">
              <input type="checkbox" checked={keepSignedIn} onChange={(e) => setKeepSignedIn(e.target.checked)} className="rounded border-dark-outline-variant bg-dark-surface-container-lowest text-dark-primary-container focus:ring-dark-primary" />
              <span data-design-text-token="body-sm" className="font-body text-body-sm text-dark-on-surface-variant">Keep me signed in on this workstation</span>
            </label>

            <button data-component-id="button-primary" data-component-type="button" data-component-variant="primary" type="submit" disabled={loading} className="w-full mt-2 inline-flex items-center justify-center gap-2 px-5 py-3 rounded-full ems-btn-primary text-dark-on-secondary transition-colors duration-state-change cursor-pointer border-0 disabled:opacity-60">
              <span data-design-text-token="label-lg" className="font-body text-label-lg">{loading ? 'Signing in…' : 'Sign In to Workspace'}</span>
            </button>
          </form>

          <div className="pt-4 border-t border-dark-outline-variant flex flex-col gap-3">
            <span data-design-text-token="label-sm" className="font-body text-label-sm text-dark-on-surface-variant text-center">Quick Demo Role Switch</span>
            <div className="grid grid-cols-3 gap-2">
              {DEMO_ROLES.map((role) => (
                <button key={role.label} type="button" disabled={loading || !role.email} title={role.email ? `Fill ${role.label} demo account` : 'Register this account type first'} onClick={() => { setEmail(role.email); setPassword(role.password); doLogin(role.email, role.password); }} className="px-3 py-1.5 rounded-full bg-dark-surface-container border border-dark-outline-variant text-label-sm text-dark-on-surface hover:border-dark-primary transition-colors duration-state-change cursor-pointer disabled:opacity-50" style={{ borderStyle: 'solid', borderWidth: 1 }}>
                  {role.label}
                </button>
              ))}
            </div>
          </div>
        </div>

      </div>
    </main>
  );
}
