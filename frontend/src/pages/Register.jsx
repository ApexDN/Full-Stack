import React, { useState } from 'react';
import { Link, useNavigate } from 'react-router-dom';
import { API_URL } from '../auth.js';

const ROLES = [
  { id: 'attendee', icon: 'confirmation_number', title: 'Attendee', desc: 'Buy tickets & view QR passes', label: 'City (Optional)', submit: 'Create Attendee Account' },
  { id: 'organizer', icon: 'event_available', title: 'Organizer', desc: 'Plan events, cues & floor plans', label: 'Organization / Company', submit: 'Create Organizer Account' },
  { id: 'hotel', icon: 'hotel_class', title: 'Hotel Admin', desc: 'Manage halls, menus & handoffs', label: 'Hotel / Venue Name', submit: 'Create Hotel Admin Account' },
];

export default function Register() {
  const navigate = useNavigate();
  const [role, setRole] = useState('organizer');
  const [name, setName] = useState('');
  const [org, setOrg] = useState('');
  const [email, setEmail] = useState('');
  const [password, setPassword] = useState('');
  const [error, setError] = useState('');
  const [loading, setLoading] = useState(false);

  const active = ROLES.find((r) => r.id === role) || ROLES[1];

  async function submit(e) {
    e.preventDefault();
    setLoading(true);
    setError('');
    try {
      if (role !== 'attendee') {
        throw new Error(`${active.title} accounts are created by a platform admin. Please register as an attendee, or contact your admin.`);
      }
      const res = await fetch(`${API_URL}/auth/register`, {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ name: name.trim(), email: email.trim().toLowerCase(), password })
      });
      const body = await res.json().catch(() => ({}));
      if (!res.ok || body.success === false) throw new Error(body.message || 'Register failed');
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
    <div className="stitch-root">
      <div className="min-h-screen flex flex-col justify-between p-6 bg-dark-surface ems-shade-bg text-dark-on-surface font-body antialiased">
        <header className="max-w-7xl w-full mx-auto flex items-center justify-between">
          <Link to="/" className="flex items-center gap-2.5 text-dark-on-surface" style={{ textDecoration: 'none' }}>
            <img src="/stitch/login/logo.png" alt="Marquee Logo" className="w-9 h-9 object-contain" />
            <span data-design-text-token="headline-md" className="font-headline text-headline-md">Marquee</span>
          </Link>
          <Link to="/login" className="text-label-lg text-dark-primary hover:underline" style={{ textDecoration: 'none' }}>Already have an account? Log in</Link>
        </header>

        <main className="flex-1 flex items-center justify-center py-8">
          <div className="w-full max-w-6xl grid grid-cols-1 lg:grid-cols-12 bg-dark-surface-container-low border border-dark-outline-variant rounded-lg overflow-hidden">

            <div className="lg:col-span-5 relative min-h-[420px] lg:min-h-[600px] flex flex-col justify-between p-8 lg:p-10 bg-dark-surface-container-lowest">
              <img src="/stitch/login/hero.jpg" alt="Winter Jazz and Culinary Gala live performance" className="absolute inset-0 w-full h-full object-cover opacity-55" />
              <div className="absolute inset-0 bg-gradient-to-t from-dark-surface-container-lowest via-dark-surface-container-lowest/65 to-dark-surface-container-lowest/45"></div>

              <div className="relative z-10 flex items-center justify-between">
                <span data-design-text-token="label-lg" className="font-headline text-label-lg uppercase tracking-widest text-dark-secondary">Get Started</span>
                <span data-component-id="badge-status" data-component-type="badge" data-component-variant="status" className="px-3 py-1 rounded-full bg-dark-surface-container-low border border-dark-outline-variant text-dark-primary">
                  <span data-design-text-token="label-sm" className="font-body text-label-sm">3 Role Portals</span>
                </span>
              </div>

              <div className="relative z-10 flex flex-col gap-5">
                <div className="flex flex-col gap-2">
                  <h2 data-design-text-token="headline-lg" className="font-headline text-headline-lg text-dark-on-surface text-balance">One workspace for organizers, venues, and guests.</h2>
                  <p data-design-text-token="body-md" className="font-body text-body-md text-dark-on-surface-variant text-pretty">Choose your role to unlock 2D floor plan handoffs, smart performer matching, or instant QR passes.</p>
                </div>

                <div className="flex flex-col gap-2.5 pt-4 border-t border-dark-outline-variant">
                  <div className="flex items-center gap-2.5">
                    <span className="material-symbols-outlined text-dark-secondary text-[18px]">check_circle</span>
                    <span data-design-text-token="body-sm" className="font-body text-body-sm text-dark-on-surface">2D banquet layouts synced with hotel admins</span>
                  </div>
                  <div className="flex items-center gap-2.5">
                    <span className="material-symbols-outlined text-dark-secondary text-[18px]">check_circle</span>
                    <span data-design-text-token="body-sm" className="font-body text-body-sm text-dark-on-surface">Automated 30-min &amp; 10-min stage cue dispatch</span>
                  </div>
                  <div className="flex items-center gap-2.5">
                    <span className="material-symbols-outlined text-dark-secondary text-[18px]">check_circle</span>
                    <span data-design-text-token="body-sm" className="font-body text-body-sm text-dark-on-surface">Instant QR e-ticketing and post-event P&amp;L</span>
                  </div>
                </div>
              </div>
            </div>

            <div className="lg:col-span-7 p-8 lg:p-10 flex flex-col justify-center gap-6">
              <div className="flex flex-col gap-1.5">
                <h1 data-design-text-token="headline-lg" className="font-headline text-headline-lg text-dark-on-surface">Create your Marquee account</h1>
                <p data-design-text-token="body-md" className="font-body text-body-md text-dark-on-surface-variant">Select your primary role to tailor your workspace and permissions.</p>
              </div>

              <div className="grid grid-cols-1 sm:grid-cols-3 gap-3" role="radiogroup" aria-label="Account role">
                {ROLES.map((r) => {
                  const selected = role === r.id;
                  return (
                    <button key={r.id} type="button" onClick={() => setRole(r.id)} className={`role-btn p-4 rounded-md text-left flex flex-col gap-1.5 transition-colors duration-state-change cursor-pointer ${selected ? 'border-2 border-dark-primary bg-dark-surface-variant' : 'border border-dark-outline-variant bg-dark-surface-container hover:border-dark-primary'}`} style={{ borderStyle: 'solid' }}>
                      <span className={`material-symbols-outlined text-[22px] ${selected ? 'text-dark-primary' : 'text-dark-on-surface-variant'}`}>{r.icon}</span>
                      <span data-design-text-token="title-md" className="font-body text-title-md text-dark-on-surface">{r.title}</span>
                      <span data-design-text-token="body-sm" className="font-body text-body-sm text-dark-on-surface-variant">{r.desc}</span>
                    </button>
                  );
                })}
              </div>

              {error ? <p role="alert" className="text-body-sm text-dark-error" style={{ margin: 0 }}>{error}</p> : null}

              <form className="flex flex-col gap-4" onSubmit={submit}>
                <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
                  <label data-component-id="input-field-text" data-component-type="input-field" data-component-variant="text" className="flex flex-col gap-1.5">
                    <span data-design-text-token="label-md" className="font-body text-label-md text-dark-on-surface">Full Name</span>
                    <input type="text" value={name} onChange={(e) => setName(e.target.value)} placeholder="Elena Vance" className="w-full px-3.5 py-2.5 rounded bg-dark-surface-container-lowest border border-dark-outline-variant text-body-md text-dark-on-surface placeholder:text-dark-on-surface-variant focus:outline-none focus:border-dark-primary focus:ring-1 focus:ring-dark-primary" style={{ borderStyle: 'solid', borderWidth: 1 }} required />
                  </label>

                  <label id="org-field" data-component-id="input-field-text" data-component-type="input-field" data-component-variant="text" className="flex flex-col gap-1.5">
                    <span id="org-label" data-design-text-token="label-md" className="font-body text-label-md text-dark-on-surface">{active.label}</span>
                    <input type="text" value={org} onChange={(e) => setOrg(e.target.value)} placeholder={role === 'hotel' ? 'Grand Meridian Hotel' : role === 'attendee' ? 'Colombo' : 'Vance Live Productions'} className="w-full px-3.5 py-2.5 rounded bg-dark-surface-container-lowest border border-dark-outline-variant text-body-md text-dark-on-surface placeholder:text-dark-on-surface-variant focus:outline-none focus:border-dark-primary focus:ring-1 focus:ring-dark-primary" style={{ borderStyle: 'solid', borderWidth: 1 }} />
                  </label>
                </div>

                <label data-component-id="input-field-text" data-component-type="input-field" data-component-variant="email" className="flex flex-col gap-1.5">
                  <span data-design-text-token="label-md" className="font-body text-label-md text-dark-on-surface">Email Address</span>
                  <input type="email" value={email} onChange={(e) => setEmail(e.target.value)} placeholder="elena@vancelive.com" className="w-full px-3.5 py-2.5 rounded bg-dark-surface-container-lowest border border-dark-outline-variant text-body-md text-dark-on-surface placeholder:text-dark-on-surface-variant focus:outline-none focus:border-dark-primary focus:ring-1 focus:ring-dark-primary" style={{ borderStyle: 'solid', borderWidth: 1 }} required />
                </label>

                <label data-component-id="input-field-text" data-component-type="input-field" data-component-variant="password" className="flex flex-col gap-1.5">
                  <span data-design-text-token="label-md" className="font-body text-label-md text-dark-on-surface">Password</span>
                  <input type="password" value={password} onChange={(e) => setPassword(e.target.value)} placeholder="Minimum 8 characters" className="w-full px-3.5 py-2.5 rounded bg-dark-surface-container-lowest border border-dark-outline-variant text-body-md text-dark-on-surface placeholder:text-dark-on-surface-variant focus:outline-none focus:border-dark-primary focus:ring-1 focus:ring-dark-primary" style={{ borderStyle: 'solid', borderWidth: 1 }} required />
                </label>

                <button data-component-id="button-primary" data-component-type="button" data-component-variant="primary" type="submit" disabled={loading} className="w-full mt-2 inline-flex items-center justify-center gap-2 px-5 py-3 rounded-full ems-btn-primary text-dark-on-secondary transition-colors duration-state-change cursor-pointer border-0 disabled:opacity-60">
                  <span data-design-text-token="label-lg" className="font-body text-label-lg">{loading ? 'Creating account…' : active.submit}</span>
                </button>
              </form>
            </div>

          </div>
        </main>

        <footer className="text-center text-body-sm text-dark-on-surface-variant">
          © 2026 Marquee Event Systems · Role permissions can be updated by Platform Admin
        </footer>
      </div>
    </div>
  );
}
