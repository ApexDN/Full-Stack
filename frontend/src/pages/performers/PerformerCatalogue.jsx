// Chamika — Performer catalogue: list, search, add, edit, delete
import React, { useEffect, useState } from 'react';
import { Link } from 'react-router-dom';
import { performerApi, CATEGORIES, styles } from '../../api/performerApi.js';

const EMPTY = {
  name: '', category: 'band', genre: '', description: '', feeMin: '', feeMax: '',
  rating: '', maxAudience: '', contactEmail: '', contactPhone: '', imageUrl: '',
  sampleLinks: '', listingStatus: 'active'
};

// Turn the form strings into the shape the API expects
function toPayload(form) {
  const num = (v) => (v === '' ? undefined : Number(v));
  return {
    ...form,
    feeMin: num(form.feeMin),
    feeMax: num(form.feeMax),
    rating: num(form.rating),
    maxAudience: num(form.maxAudience),
    sampleLinks: form.sampleLinks.split(',').map((s) => s.trim()).filter(Boolean)
  };
}

function toForm(p) {
  const form = { ...EMPTY };
  Object.keys(EMPTY).forEach((k) => {
    if (p[k] !== undefined && p[k] !== null) form[k] = String(p[k]);
  });
  form.sampleLinks = (p.sampleLinks || []).join(', ');
  return form;
}

export default function PerformerCatalogue() {
  const [performers, setPerformers] = useState([]);
  const [filters, setFilters] = useState({ search: '', category: '' });
  const [form, setForm] = useState(EMPTY);
  const [editingId, setEditingId] = useState(null);
  const [showForm, setShowForm] = useState(false);
  const [error, setError] = useState('');
  const [loading, setLoading] = useState(false);

  async function load() {
    setLoading(true);
    setError('');
    try {
      setPerformers(await performerApi.list(filters));
    } catch (err) {
      setError(err.message);
    } finally {
      setLoading(false);
    }
  }

  useEffect(() => { load(); }, [filters.category]);

  function startCreate() {
    setForm(EMPTY);
    setEditingId(null);
    setShowForm(true);
  }

  function startEdit(p) {
    setForm(toForm(p));
    setEditingId(p._id);
    setShowForm(true);
  }

  async function save(e) {
    e.preventDefault();
    setError('');
    try {
      if (editingId) await performerApi.update(editingId, toPayload(form));
      else await performerApi.create(toPayload(form));
      setShowForm(false);
      await load();
    } catch (err) {
      setError(err.message);
    }
  }

  async function remove(p) {
    if (!window.confirm(`Delete ${p.name}? This cannot be undone.`)) return;
    try {
      await performerApi.remove(p._id);
      await load();
    } catch (err) {
      setError(err.message);
    }
  }

  const field = (key, label, props = {}) => (
    <label style={{ display: 'grid', gap: 4, fontSize: 13 }}>
      {label}
      <input style={styles.input} value={form[key]} onChange={(e) => setForm({ ...form, [key]: e.target.value })} {...props} />
    </label>
  );

  return (
    <main style={styles.page}>
      <header style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', gap: 12, flexWrap: 'wrap' }}>
        <div>
          <h1 style={{ margin: 0 }}>Performer Catalogue</h1>
          <p style={styles.muted}>Browse, add and manage performers for your events.</p>
        </div>
        <div style={{ display: 'flex', gap: 8 }}>
          <Link to="/performers/suggestions" style={{ ...styles.secondary, textDecoration: 'none', color: '#0f172a' }}>Smart suggestions</Link>
          <Link to="/bookings" style={{ ...styles.secondary, textDecoration: 'none', color: '#0f172a' }}>Bookings</Link>
          <button style={styles.button} onClick={startCreate}>+ Add performer</button>
        </div>
      </header>

      <form
        onSubmit={(e) => { e.preventDefault(); load(); }}
        style={{ display: 'flex', gap: 8, margin: '12px 0 20px', flexWrap: 'wrap' }}
      >
        <input
          style={{ ...styles.input, flex: '1 1 240px' }}
          placeholder="Search by name"
          value={filters.search}
          onChange={(e) => setFilters({ ...filters, search: e.target.value })}
        />
        <select style={styles.input} value={filters.category} onChange={(e) => setFilters({ ...filters, category: e.target.value })}>
          <option value="">All categories</option>
          {CATEGORIES.map((c) => <option key={c} value={c}>{c}</option>)}
        </select>
        <button style={styles.secondary} type="submit">Search</button>
      </form>

      {error && <p style={styles.error}>{error}</p>}

      {showForm && (
        <form onSubmit={save} style={{ ...styles.card, marginBottom: 20, display: 'grid', gap: 12 }}>
          <h2 style={{ margin: 0 }}>{editingId ? 'Edit performer' : 'New performer'}</h2>
          <div style={{ display: 'grid', gridTemplateColumns: 'repeat(auto-fit, minmax(200px, 1fr))', gap: 12 }}>
            {field('name', 'Name *', { required: true })}
            <label style={{ display: 'grid', gap: 4, fontSize: 13 }}>
              Category *
              <select style={styles.input} value={form.category} onChange={(e) => setForm({ ...form, category: e.target.value })}>
                {CATEGORIES.map((c) => <option key={c} value={c}>{c}</option>)}
              </select>
            </label>
            {field('genre', 'Genre')}
            {field('feeMin', 'Min fee (LKR)', { type: 'number', min: 0 })}
            {field('feeMax', 'Max fee (LKR)', { type: 'number', min: 0 })}
            {field('rating', 'Rating (0-5)', { type: 'number', min: 0, max: 5, step: 0.1 })}
            {field('maxAudience', 'Max audience (0 = any)', { type: 'number', min: 0 })}
            {field('contactEmail', 'Contact email', { type: 'email' })}
            {field('contactPhone', 'Contact phone')}
            {field('imageUrl', 'Image URL')}
            {field('sampleLinks', 'Sample links (comma separated)')}
            <label style={{ display: 'grid', gap: 4, fontSize: 13 }}>
              Listing status
              <select style={styles.input} value={form.listingStatus} onChange={(e) => setForm({ ...form, listingStatus: e.target.value })}>
                <option value="active">active</option>
                <option value="inactive">inactive</option>
              </select>
            </label>
          </div>
          <label style={{ display: 'grid', gap: 4, fontSize: 13 }}>
            Description
            <textarea style={{ ...styles.input, minHeight: 70 }} value={form.description} onChange={(e) => setForm({ ...form, description: e.target.value })} />
          </label>
          <div style={{ display: 'flex', gap: 8 }}>
            <button style={styles.button} type="submit">{editingId ? 'Save changes' : 'Create performer'}</button>
            <button style={styles.secondary} type="button" onClick={() => setShowForm(false)}>Cancel</button>
          </div>
        </form>
      )}

      {loading && <p style={styles.muted}>Loading…</p>}
      {!loading && performers.length === 0 && <p style={styles.muted}>No performers yet. Add your first one.</p>}

      <section style={{ display: 'grid', gridTemplateColumns: 'repeat(auto-fill, minmax(280px, 1fr))', gap: 14 }}>
        {performers.map((p) => (
          <article key={p._id} style={{ ...styles.card, display: 'grid', gap: 8 }}>
            {p.imageUrl && <img src={p.imageUrl} alt="" style={{ width: '100%', height: 140, objectFit: 'cover', borderRadius: 8 }} />}
            <div style={{ display: 'flex', justifyContent: 'space-between', gap: 8 }}>
              <strong>{p.name}</strong>
              <span style={styles.badge}>{p.category}</span>
            </div>
            <span style={styles.muted}>
              {p.genre || '—'} · ★ {p.rating ?? 0} · LKR {p.feeMin?.toLocaleString()}–{p.feeMax?.toLocaleString()}
            </span>
            {p.listingStatus !== 'active' && <span style={{ ...styles.badge, background: '#f1f5f9' }}>inactive</span>}
            <div style={{ display: 'flex', gap: 6, flexWrap: 'wrap' }}>
              <button style={styles.secondary} onClick={() => startEdit(p)}>Edit</button>
              <Link to={`/performers/${p._id}/availability`} style={{ ...styles.secondary, textDecoration: 'none', color: '#0f172a' }}>Availability</Link>
              <button style={styles.danger} onClick={() => remove(p)}>Delete</button>
            </div>
          </article>
        ))}
      </section>
    </main>
  );
}
