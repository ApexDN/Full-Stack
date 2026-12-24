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

export default function Login() {
  const navigate = useNavigate();
  const [email, setEmail] = useState('');
  const [password, setPassword] = useState('');
  const [error, setError] = useState('');
  const [loading, setLoading] = useState(false);
  const [user, setUser] = useState(storedUser);

  async function submit(e) {
    e.preventDefault();
    setLoading(true);
    setError('');
    try {
      const res = await fetch(`${API_URL}/auth/login`, {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ email: email.trim().toLowerCase(), password })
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

  function logout() {
    localStorage.removeItem('token');
    localStorage.removeItem('user');
    window.dispatchEvent(new Event('auth-changed'));
    setUser(null);
  }

  if (user) {
    return (
      <main className="auth-page">
        <section className="auth-card">
          <h1>Logged in</h1>
          <p className="muted">{user.email} · {user.role}</p>
          <button className="btn" style={{ width: '100%' }} type="button" onClick={() => navigate('/console')}>Open Live Stage Console</button>
          <div style={{ height: 10 }} />
          <button className="btn btn-secondary" style={{ width: '100%' }} type="button" onClick={logout}>Logout</button>
        </section>
      </main>
    );
  }

  return (
    <main className="auth-page">
      <section className="auth-card">
        <h1>Login</h1>
        <p className="muted">Use your EventFlow account to open the Live Stage Console.</p>
        <form onSubmit={submit}>
          <input className="input" type="email" value={email} onChange={(e) => setEmail(e.target.value)} placeholder="Email" aria-label="Email" required />
          <input className="input" type="password" value={password} onChange={(e) => setPassword(e.target.value)} placeholder="Password" aria-label="Password" required />
          <button className="btn" style={{ width: '100%' }} type="submit" disabled={loading}>{loading ? 'Logging in…' : 'Login'}</button>
        </form>
        {error ? <p className="error-box" style={{ marginTop: 12 }}>{error}</p> : null}
        <p className="muted">New here? <Link to="/register">Create account</Link></p>
      </section>
    </main>
  );
}
