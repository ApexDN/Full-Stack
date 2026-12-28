// Chamika — Performer catalogue: list, search, add, edit, delete
import React, { useEffect, useState } from 'react';
import { Link } from 'react-router-dom';
import { performerApi, CATEGORIES } from '../../api/performerApi.js';
import PerformerShell, { darkLabel, primaryBtn } from './PerformerShell.jsx';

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

const lkr = (n) => `LKR ${(n || 0).toLocaleString()}`;

export default function PerformerCatalogue() {
  const [performers, setPerformers] = useState([]);
  const [filters, setFilters] = useState({ search: '', category: '' });
  const [form, setForm] = useState(EMPTY);
  const [editingId, setEditingId] = useState(null);
  const [showForm, setShowForm] = useState(false);
  const [error, setError] = useState('');
  const [success, setSuccess] = useState('');
  const [loading, setLoading] = useState(false);

  async function load(current = filters) {
    setLoading(true);
    setError('');
    try {
      setPerformers(await performerApi.list(current));
    } catch (err) {
      setError(err.message);
    } finally {
      setLoading(false);
    }
  }

  // Reload when the category pill changes (search runs on submit)
  useEffect(() => { load(); }, [filters.category]); // eslint-disable-line react-hooks/exhaustive-deps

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
    setSuccess('');
    try {
      if (editingId) await performerApi.update(editingId, toPayload(form));
      else await performerApi.create(toPayload(form));
      setShowForm(false);
      setSuccess(editingId ? 'Performer updated.' : 'Performer created.');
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
    <label style={darkLabel}>
      {label}
      <input className="stitch-dark-input" value={form[key]} onChange={(e) => setForm({ ...form, [key]: e.target.value })} {...props} />
    </label>
  );

  const active = performers.filter((p) => p.listingStatus === 'active');
  const rated = performers.filter((p) => p.rating > 0);
  const avgRating = rated.length ? (rated.reduce((s, p) => s + p.rating, 0) / rated.length).toFixed(1) : '—';

  return (
    <PerformerShell
      title="Performer Catalogue"
      actions={(
        <>
          <Link className="stitch-btn-secondary-dark" to="/performers/suggestions">Smart Suggestions</Link>
          <Link className="stitch-btn-secondary-dark" to="/bookings">Bookings</Link>
          <button className="stitch-btn-primary" style={primaryBtn} type="button" onClick={startCreate}>Add Performer</button>
        </>
      )}
    >
      <section className="stitch-tasks-head">
        <div>
          <h1 className="stitch-tasks-title">Performer Catalogue</h1>
          <p className="stitch-tasks-sub">Browse, add and manage performers, their fees and availability.</p>
        </div>
        <div className="stitch-pill-row">
          {['', ...CATEGORIES].map((c) => (
            <button
              key={c || 'all'}
              type="button"
              className={`stitch-pill-btn${filters.category === c ? ' active' : ''}`}
              onClick={() => setFilters({ ...filters, category: c })}
            >
              {c || 'All'}
            </button>
          ))}
        </div>
      </section>

      <section className="stitch-metrics">
        <article className="stitch-metric">
          <span className="stitch-metric-label">Performers</span>
          <span className="stitch-metric-value">{loading ? '…' : performers.length}</span>
          <span className="stitch-metric-sub">{filters.category ? `in “${filters.category}”` : 'in the catalogue'}</span>
        </article>
        <article className="stitch-metric">
          <span className="stitch-metric-label">Active Listings</span>
          <span className="stitch-metric-value" style={{ color: '#c5fe32' }}>{active.length}</span>
          <span className="stitch-metric-sub">{performers.length - active.length} inactive</span>
        </article>
        <article className="stitch-metric">
          <span className="stitch-metric-label">Average Rating</span>
          <span className="stitch-metric-value">{avgRating}</span>
          <span className="stitch-metric-sub">out of 5</span>
        </article>
        <article className="stitch-metric">
          <span className="stitch-metric-label">Lowest Starting Fee</span>
          <span className="stitch-metric-value" style={{ color: '#d3bbff' }}>
            {performers.length ? lkr(Math.min(...performers.map((p) => p.feeMin || 0))) : '—'}
          </span>
          <span className="stitch-metric-sub">across listed performers</span>
        </article>
      </section>

      <form className="stitch-pick" onSubmit={(e) => { e.preventDefault(); load(); }}>
        <input
          className="stitch-dark-input grow"
          placeholder="Search performers by name"
          value={filters.search}
          onChange={(e) => setFilters({ ...filters, search: e.target.value })}
          aria-label="Search performers"
        />
        <button className="stitch-btn-secondary-dark" type="submit">Search</button>
      </form>

      {error ? <p className="stitch-error" role="alert" style={{ margin: 0 }}>{error}</p> : null}
      {success ? <p style={{ margin: 0, color: '#c5fe32', fontSize: 13 }}>{success}</p> : null}

      {showForm ? (
        <form onSubmit={save} className="stitch-section-panel" style={{ display: 'grid', gap: 14 }}>
          <div>
            <h2 className="stitch-section-h">{editingId ? 'Edit performer' : 'New performer'}</h2>
            <p className="stitch-section-sub" style={{ margin: 0 }}>Fields marked * are required.</p>
          </div>
          <div style={{ display: 'grid', gridTemplateColumns: 'repeat(auto-fit, minmax(200px, 1fr))', gap: 12 }}>
            {field('name', 'Name *', { required: true })}
            <label style={darkLabel}>
              Category *
              <select className="stitch-dark-input" value={form.category} onChange={(e) => setForm({ ...form, category: e.target.value })}>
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
            <label style={darkLabel}>
              Listing status
              <select className="stitch-dark-input" value={form.listingStatus} onChange={(e) => setForm({ ...form, listingStatus: e.target.value })}>
                <option value="active">active</option>
                <option value="inactive">inactive</option>
              </select>
            </label>
          </div>
          <label style={darkLabel}>
            Description
            <textarea className="stitch-dark-textarea" rows={3} value={form.description} onChange={(e) => setForm({ ...form, description: e.target.value })} />
          </label>
          <div style={{ display: 'flex', gap: 8 }}>
            <button className="stitch-btn-primary" style={primaryBtn} type="submit">{editingId ? 'Save changes' : 'Create performer'}</button>
            <button className="stitch-btn-secondary-dark" type="button" onClick={() => setShowForm(false)}>Cancel</button>
          </div>
        </form>
      ) : null}

      {!loading && performers.length === 0 ? (
        <p className="stitch-tasks-sub">No performers found. Use <strong>Add Performer</strong> to create one.</p>
      ) : null}

      <section style={{ display: 'grid', gridTemplateColumns: 'repeat(auto-fill, minmax(280px, 1fr))', gap: 16 }}>
        {performers.map((p) => (
          <article key={p._id} className="stitch-tpl-card">
            {p.imageUrl ? <img src={p.imageUrl} alt="" style={{ width: '100%', height: 140, objectFit: 'cover', borderRadius: 8 }} /> : null}
            <div className="stitch-tpl-top">
              <span className="stitch-tpl-pill">{p.category}</span>
              <span className="stitch-tpl-count">★ {p.rating ?? 0}</span>
            </div>
            <div>
              <h3 className="stitch-tpl-name">{p.name}</h3>
              <p className="stitch-tpl-desc">
                {p.genre || 'No genre'} · {lkr(p.feeMin)}–{(p.feeMax || 0).toLocaleString()}
                {p.maxAudience ? ` · up to ${p.maxAudience} guests` : ''}
              </p>
              {p.description ? <p className="stitch-tpl-desc" style={{ marginTop: 6 }}>{p.description}</p> : null}
            </div>
            {p.listingStatus !== 'active' ? <span className="stitch-tpl-pill alt" style={{ alignSelf: 'flex-start' }}>inactive</span> : null}
            <div className="stitch-pill-row">
              <button className="stitch-pill-btn" type="button" onClick={() => startEdit(p)}>Edit</button>
              <Link className="stitch-pill-btn" to={`/performers/${p._id}/availability`}>Availability</Link>
              <button className="stitch-pill-btn" type="button" style={{ color: '#ffb4ab' }} onClick={() => remove(p)}>Delete</button>
            </div>
          </article>
        ))}
      </section>
    </PerformerShell>
  );
}
