
import React, { useState } from 'react';
import { Link, useNavigate } from 'react-router-dom';

const API_URL =
  import.meta.env.VITE_API_URL || 'http://localhost:5000/api';

const styles = {
  page: {
    fontFamily: 'system-ui',
    minHeight: '80vh',
    display: 'grid',
    placeItems: 'center',
    padding: 24
  },

  card: {
    width: '100%',
    maxWidth: 420,
    border: '1px solid #e2e8f0',
    borderRadius: 16,
    padding: 24,
    background: '#ffffff',
    color: '#0f172a'
  },

  input: {
    width: '100%',
    padding: '10px 12px',
    border: '1px solid #cbd5e1',
    borderRadius: 8,
    marginBottom: 12,
    boxSizing: 'border-box',
    backgroundColor: '#ffffff',
    color: '#0f172a',
    fontSize: 15,
    outlineColor: '#0f766e',
    opacity: 1,
    WebkitTextFillColor: '#0f172a'
  },

  button: {
    width: '100%',
    padding: '10px 16px',
    border: 0,
    borderRadius: 8,
    background: '#0f766e',
    color: '#ffffff',
    cursor: 'pointer',
    fontSize: 15
  },

  muted: {
    color: '#64748b'
  },

  error: {
    color: '#dc2626',
    background: '#fef2f2',
    padding: 10,
    borderRadius: 8,
    fontSize: 14
  }
};

export default function Register() {
  const navigate = useNavigate();

  const [name, setName] = useState('');
  const [email, setEmail] = useState('');
  const [password, setPassword] = useState('');
  const [phone, setPhone] = useState('');
  const [error, setError] = useState('');
  const [loading, setLoading] = useState(false);

  async function submit(e) {
    e.preventDefault();

    setLoading(true);
    setError('');

    try {
      const payload = {
        name: name.trim(),
        email: email.trim().toLowerCase(),
        password
      };

      if (phone.trim()) {
        payload.phone = phone.trim();
      }

      const res = await fetch(`${API_URL}/auth/register`, {
        method: 'POST',
        headers: {
          'Content-Type': 'application/json'
        },
        body: JSON.stringify(payload)
      });

      const body = await res.json().catch(() => ({}));

      if (!res.ok || body.success === false) {
        throw new Error(body.message || 'Register failed');
      }

      localStorage.setItem('token', body.data.token);
      localStorage.setItem('user', JSON.stringify(body.data.user));

      navigate('/console');

    } catch (err) {
      setError(err.message || 'Something went wrong');

    } finally {
      setLoading(false);
    }
  }

  return (
    <main style={styles.page}>
      <style>
        {`
          .register-input::placeholder {
            color: #94a3b8 !important;
            opacity: 1;
          }

          .register-input:-webkit-autofill,
          .register-input:-webkit-autofill:hover,
          .register-input:-webkit-autofill:focus {
            -webkit-text-fill-color: #0f172a !important;
            caret-color: #0f172a;
          }

          .register-input:focus {
            border-color: #0f766e !important;
          }
        `}
      </style>

      <section style={styles.card}>
        <h1 style={{ marginTop: 0, color: '#0f172a' }}>
          Register
        </h1>

        <p style={styles.muted}>
          Create your EventFlow account. New accounts start as attendee.
        </p>

        <form onSubmit={submit}>
          <input
            className="register-input"
            style={styles.input}
            value={name}
            onChange={(e) => setName(e.target.value)}
            placeholder="Full name"
            aria-label="Full name"
            autoComplete="name"
            required
          />

          <input
            className="register-input"
            style={styles.input}
            type="email"
            value={email}
            onChange={(e) => setEmail(e.target.value)}
            placeholder="Email"
            aria-label="Email"
            autoComplete="email"
            required
          />

          <input
            className="register-input"
            style={styles.input}
            type="password"
            value={password}
            onChange={(e) => setPassword(e.target.value)}
            placeholder="Password"
            aria-label="Password"
            autoComplete="new-password"
            required
          />

          <input
            className="register-input"
            style={styles.input}
            value={phone}
            onChange={(e) => setPhone(e.target.value)}
            placeholder="Phone (optional)"
            aria-label="Phone"
            autoComplete="tel"
          />

          <button
            style={{
              ...styles.button,
              opacity: loading ? 0.7 : 1
            }}
            type="submit"
            disabled={loading}
          >
            {loading ? 'Creating...' : 'Create account'}
          </button>
        </form>

        {error && (
          <p style={styles.error}>
            {error}
          </p>
        )}

        <p style={styles.muted}>
          Already have an account?{' '}
          <Link to="/login" style={{ color: '#0f766e' }}>
            Login
          </Link>
        </p>
      </section>
    </main>
  );
}
