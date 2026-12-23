import React, { useState } from 'react';
import { Link, useNavigate } from 'react-router-dom';

const API_URL = import.meta.env.VITE_API_URL || 'http://localhost:5000/api';

const styles = {
  page: { fontFamily: 'system-ui', minHeight: '80vh', display: 'grid', placeItems: 'center', padding: 24 },
  card: { width: '100%', maxWidth: 420, border: '1px solid #e2e8f0', borderRadius: 16, padding: 24, background: '#fff' },
  input: { width: '100%', padding: '10px 12px', border: '1px solid #cbd5e1', borderRadius: 8, marginBottom: 12, boxSizing: 'border-box' },
  button: { width: '100%', padding: '10px 16px', border: 0, borderRadius: 8, background: '#0f766e', color: '#fff', cursor: 'pointer' },
  secondary: { width: '100%', padding: '10px 16px', borderRadius: 8, border: '1px solid #cbd5e1', background: '#fff', cursor: 'pointer' },
  muted: { color: '#64748b' }
};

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
    setUser(null);
  }

  if (user) {
    return (
      <main style={styles.page}>
        <section style={styles.card}>
          <h1 style={{ marginTop: 0 }}>Logged in</h1>
          <p style={styles.muted}>{user.email} · {user.role}</p>
          <button style={styles.button} type="button" onClick={() => navigate('/console')}>Open Live Stage Console</button>
          <p />
          <button style={styles.secondary} type="button" onClick={logout}>Logout</button>
        </section>
      </main>
    );
  }

  return (
    <main style={styles.page}>
      <section style={styles.card}>
        <h1 style={{ marginTop: 0 }}>Login</h1>
        <p style={styles.muted}>Use your EventFlow account to open the Live Stage Console.</p>
        <form onSubmit={submit}>
          <input style={styles.input} type="email" value={email} onChange={(e) => setEmail(e.target.value)} placeholder="Email" aria-label="Email" required />
          <input style={styles.input} type="password" value={password} onChange={(e) => setPassword(e.target.value)} placeholder="Password" aria-label="Password" required />
          <button style={styles.button} type="submit" disabled={loading}>{loading ? 'Logging in…' : 'Login'}</button>
        </form>
        {error ? <p>{error}</p> : null}
        <p style={styles.muted}>New here? <Link to="/register">Create account</Link></p>
      </section>
    </main>
  );
}
