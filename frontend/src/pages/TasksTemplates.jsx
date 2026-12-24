import React, { useEffect, useState } from 'react';
import { useParams, useSearchParams } from 'react-router-dom';

const API_URL = import.meta.env.VITE_API_URL || 'http://localhost:5000/api';

const styles = {
  page: { fontFamily: 'system-ui', maxWidth: 1020, margin: '0 auto', padding: 24 },
  muted: { color: '#64748b' },
  input: { padding: '10px 12px', border: '1px solid #cbd5e1', borderRadius: 8, width: '100%', boxSizing: 'border-box' },
  button: { padding: '10px 16px', border: 0, borderRadius: 8, background: '#0f766e', color: '#fff', cursor: 'pointer' },
  card: { border: '1px solid #e2e8f0', borderRadius: 12, padding: 16, marginBottom: 12, background: '#fff' },
  badge: { display: 'inline-block', padding: '2px 8px', borderRadius: 999, background: '#ecfeff', border: '1px solid #a5f3fc', fontSize: 12 },
  chip: { padding: '8px 12px', borderRadius: 999, border: '1px solid #cbd5e1', background: '#fff', cursor: 'pointer' },
  chipActive: { padding: '8px 12px', borderRadius: 999, border: '1px solid transparent', background: '#0f766e', color: '#fff', cursor: 'pointer' },
  smallBtn: { padding: '6px 10px', borderRadius: 8, border: '1px solid #cbd5e1', background: '#fff', cursor: 'pointer', fontSize: 13 },
  textarea: { padding: '10px 12px', border: '1px solid #cbd5e1', borderRadius: 8, width: '100%', fontFamily: 'inherit', resize: 'vertical' },
  sectionTitle: { marginTop: 32, marginBottom: 4 }
};

const FILTERS = ['All', 'To Do', 'In Progress', 'Blocked', 'Completed'];
const STATUSES = ['To Do', 'In Progress', 'Blocked', 'Completed'];
const REQ_STATUSES = ['Pending', 'Confirmed', 'Completed'];

export default function TasksTemplates() {
  const { eventId: routeEventId } = useParams();
  const [searchParams] = useSearchParams();
  const initialEventId = routeEventId || searchParams.get('eventId') || localStorage.getItem('eventId') || '';
  const [eventId, setEventId] = useState(initialEventId);
  const [loadedEventId, setLoadedEventId] = useState('');
  const [tasks, setTasks] = useState([]);
  const [templates, setTemplates] = useState([]);
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState('');
  const [filter, setFilter] = useState('All');
  const [savingId, setSavingId] = useState('');
  const [applyingId, setApplyingId] = useState('');
  const [creating, setCreating] = useState(false);
  const [form, setForm] = useState({ title: '', description: '', priority: 'Medium', dueDate: '', status: 'To Do' });
  const [requirements, setRequirements] = useState([]);
  const [reqCreating, setReqCreating] = useState(false);
  const [reqSavingId, setReqSavingId] = useState('');
  const [reqForm, setReqForm] = useState({ title: '', category: 'General', description: '' });
  const [creatingTemplate, setCreatingTemplate] = useState(false);
  const [tplForm, setTplForm] = useState({ name: '', eventType: 'General', checklist: '', requirements: '' });
  const [notepad, setNotepad] = useState('');
  const [notepadSaving, setNotepadSaving] = useState(false);
  const [notepadSavedAt, setNotepadSavedAt] = useState('');

  function authHeaders(extra = {}) {
    const token = localStorage.getItem('token');
    return token ? { ...extra, Authorization: `Bearer ${token}` } : extra;
  }

  async function loadAll(id = eventId) {
    const cleanId = id.trim();
    if (!cleanId) {
      setError('Enter an event ID first.');
      return;
    }
    localStorage.setItem('eventId', cleanId);
    setLoading(true);
    setError('');
    try {
      const [taskRes, tplRes, reqRes, noteRes] = await Promise.all([
        fetch(`${API_URL}/events/${cleanId}/tasks`, { headers: authHeaders() }),
        fetch(`${API_URL}/events/${cleanId}/templates`, { headers: authHeaders() }),
        fetch(`${API_URL}/events/${cleanId}/requirements`, { headers: authHeaders() }),
        fetch(`${API_URL}/events/${cleanId}/notepad`, { headers: authHeaders() })
      ]);
      const taskBody = await taskRes.json().catch(() => ({}));
      const tplBody = await tplRes.json().catch(() => ({}));
      const reqBody = await reqRes.json().catch(() => ({}));
      const noteBody = await noteRes.json().catch(() => ({}));
      if (!taskRes.ok || taskBody.success === false) throw new Error(taskBody.message || 'Could not load tasks');
      if (!tplRes.ok || tplBody.success === false) throw new Error(tplBody.message || 'Could not load templates');
      if (!reqRes.ok || reqBody.success === false) throw new Error(reqBody.message || 'Could not load requirements');
      if (!noteRes.ok || noteBody.success === false) throw new Error(noteBody.message || 'Could not load notepad');
      setLoadedEventId(cleanId);
      setTasks(Array.isArray(taskBody.data) ? taskBody.data : []);
      setTemplates(Array.isArray(tplBody.data) ? tplBody.data : []);
      setRequirements(Array.isArray(reqBody.data) ? reqBody.data : []);
      setNotepad(noteBody.data?.content || '');
      setNotepadSavedAt('');
    } catch (err) {
      setTasks([]);
      setTemplates([]);
      setRequirements([]);
      setNotepad('');
      setNotepadSavedAt('');
      setError(err.message);
    } finally {
      setLoading(false);
    }
  }

  async function createTask(e) {
    e.preventDefault();
    const id = (loadedEventId || eventId).trim();
    if (!id) {
      setError('Enter an event ID first.');
      return;
    }
    if (!form.title.trim()) {
      setError('Task title is required.');
      return;
    }
    setCreating(true);
    setError('');
    try {
      const payload = {
        title: form.title.trim(),
        description: form.description.trim(),
        priority: form.priority,
        status: form.status,
        ...(form.dueDate ? { dueDate: new Date(form.dueDate).toISOString() } : {})
      };
      const res = await fetch(`${API_URL}/events/${id}/tasks`, {
        method: 'POST',
        headers: authHeaders({ 'Content-Type': 'application/json' }),
        body: JSON.stringify(payload)
      });
      const body = await res.json().catch(() => ({}));
      if (!res.ok || body.success === false) throw new Error(body.message || 'Could not add task');
      setLoadedEventId(id);
      setTasks((prev) => [body.data, ...prev]);
      setForm({ title: '', description: '', priority: 'Medium', dueDate: '', status: 'To Do' });
    } catch (err) {
      setError(err.message);
    } finally {
      setCreating(false);
    }
  }

  async function updateStatus(task, status) {
    const id = loadedEventId;
    if (!id) return;
    setSavingId(task._id);
    setError('');
    try {
      const res = await fetch(`${API_URL}/events/${id}/tasks/${task._id}`, {
        method: 'PUT',
        headers: authHeaders({ 'Content-Type': 'application/json' }),
        body: JSON.stringify({ status })
      });
      const body = await res.json().catch(() => ({}));
      if (!res.ok || body.success === false) throw new Error(body.message || 'Could not update task');
      setTasks((prev) => prev.map((t) => (t._id === task._id ? body.data : t)));
    } catch (err) {
      setError(err.message);
    } finally {
      setSavingId('');
    }
  }

  async function createRequirement(e) {
    e.preventDefault();
    const id = (loadedEventId || eventId).trim();
    if (!id) {
      setError('Enter an event ID first.');
      return;
    }
    if (!reqForm.title.trim()) {
      setError('Requirement title is required.');
      return;
    }
    setReqCreating(true);
    setError('');
    try {
      const payload = {
        title: reqForm.title.trim(),
        category: reqForm.category.trim() || 'General',
        description: reqForm.description.trim()
      };
      const res = await fetch(`${API_URL}/events/${id}/requirements`, {
        method: 'POST',
        headers: authHeaders({ 'Content-Type': 'application/json' }),
        body: JSON.stringify(payload)
      });
      const body = await res.json().catch(() => ({}));
      if (!res.ok || body.success === false) throw new Error(body.message || 'Could not add requirement');
      setLoadedEventId(id);
      setRequirements((prev) => [body.data, ...prev]);
      setReqForm({ title: '', category: 'General', description: '' });
    } catch (err) {
      setError(err.message);
    } finally {
      setReqCreating(false);
    }
  }

  async function updateRequirementStatus(reqItem, status) {
    const id = loadedEventId;
    if (!id) return;
    setReqSavingId(reqItem._id);
    setError('');
    try {
      const res = await fetch(`${API_URL}/events/${id}/requirements/${reqItem._id}`, {
        method: 'PUT',
        headers: authHeaders({ 'Content-Type': 'application/json' }),
        body: JSON.stringify({ status })
      });
      const body = await res.json().catch(() => ({}));
      if (!res.ok || body.success === false) throw new Error(body.message || 'Could not update requirement');
      setRequirements((prev) => prev.map((r) => (r._id === reqItem._id ? body.data : r)));
    } catch (err) {
      setError(err.message);
    } finally {
      setReqSavingId('');
    }
  }

  async function createTemplate(e) {
    e.preventDefault();
    const id = (loadedEventId || eventId).trim();
    if (!id) {
      setError('Enter an event ID first.');
      return;
    }
    if (!tplForm.name.trim()) {
      setError('Template name is required.');
      return;
    }
    setCreatingTemplate(true);
    setError('');
    try {
      const checklist = tplForm.checklist
        .split('\n')
        .map((line) => line.trim())
        .filter(Boolean)
        .map((title) => ({ title, priority: 'Medium' }));
      const requirements = tplForm.requirements
        .split('\n')
        .map((line) => line.trim())
        .filter(Boolean)
        .map((title) => ({ category: 'General', title }));
      const payload = {
        name: tplForm.name.trim(),
        eventType: tplForm.eventType.trim() || 'General',
        checklist,
        requirements
      };
      const res = await fetch(`${API_URL}/events/${id}/templates`, {
        method: 'POST',
        headers: authHeaders({ 'Content-Type': 'application/json' }),
        body: JSON.stringify(payload)
      });
      const body = await res.json().catch(() => ({}));
      if (!res.ok || body.success === false) throw new Error(body.message || 'Could not create template');
      setTemplates((prev) => [body.data, ...prev]);
      setTplForm({ name: '', eventType: 'General', checklist: '', requirements: '' });
    } catch (err) {
      setError(err.message);
    } finally {
      setCreatingTemplate(false);
    }
  }

  async function saveNotepad(e) {
    e.preventDefault();
    const id = loadedEventId;
    if (!id) {
      setError('Load an event first.');
      return;
    }
    setNotepadSaving(true);
    setError('');
    try {
      const res = await fetch(`${API_URL}/events/${id}/notepad`, {
        method: 'PUT',
        headers: authHeaders({ 'Content-Type': 'application/json' }),
        body: JSON.stringify({ content: notepad })
      });
      const body = await res.json().catch(() => ({}));
      if (!res.ok || body.success === false) throw new Error(body.message || 'Could not save notepad');
      setNotepad(body.data?.content || '');
      setNotepadSavedAt(new Date().toLocaleTimeString());
    } catch (err) {
      setError(err.message);
    } finally {
      setNotepadSaving(false);
    }
  }

  async function applyTemplate(template) {
    const id = loadedEventId;
    if (!id) return;
    setApplyingId(template._id);
    setError('');
    try {
      const res = await fetch(`${API_URL}/events/${id}/templates/${template._id}/apply`, {
        method: 'POST',
        headers: authHeaders({ 'Content-Type': 'application/json' })
      });
      const body = await res.json().catch(() => ({}));
      if (!res.ok || body.success === false) throw new Error(body.message || 'Could not apply template');
      await loadAll(id);
    } catch (err) {
      setError(err.message);
    } finally {
      setApplyingId('');
    }
  }

  useEffect(() => {
    if (initialEventId) loadAll(initialEventId);
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, []);

  const visibleTasks = filter === 'All' ? tasks : tasks.filter((t) => t.status === filter);
  const completedCount = tasks.filter((t) => t.status === 'Completed').length;
  const completionRate = tasks.length ? Math.round((completedCount / tasks.length) * 100) : 0;

  return (
    <main style={styles.page}>
      <header style={{ background: '#0f172a', color: '#fff', borderRadius: 16, padding: 20, marginBottom: 20, display: 'flex', justifyContent: 'space-between', gap: 16, flexWrap: 'wrap' }}>
        <div>
          <h1 style={{ margin: '0 0 6px' }}>Tasks &amp; Templates</h1>
          <p style={{ color: '#cbd5e1', margin: 0 }}>Track deliverables and apply reusable checklists.</p>
        </div>
        <div style={{ textAlign: 'right' }}>
          <div style={{ fontSize: 28, fontWeight: 700, lineHeight: 1 }}>{completionRate}%</div>
          <div style={{ color: '#cbd5e1' }}>{completedCount} of {tasks.length} tasks closed</div>
        </div>
      </header>

      <form style={{ display: 'flex', gap: 8, flexWrap: 'wrap', marginBottom: 20 }} onSubmit={(e) => { e.preventDefault(); loadAll(); }}>
        <input style={{ ...styles.input, flex: '1 1 260px', width: 'auto' }} value={eventId} onChange={(e) => setEventId(e.target.value)} placeholder="Event ID" aria-label="Event ID" />
        <button style={styles.button} type="submit" disabled={loading}>{loading ? 'Loading…' : 'Load'}</button>
      </form>

      <form onSubmit={createTask} style={{ display: 'grid', gridTemplateColumns: 'repeat(auto-fit, minmax(190px, 1fr))', gap: 8, marginBottom: 20 }}>
        <input style={styles.input} value={form.title} onChange={(e) => setForm({ ...form, title: e.target.value })} placeholder="Task title *" aria-label="Task title" />
        <input style={styles.input} value={form.description} onChange={(e) => setForm({ ...form, description: e.target.value })} placeholder="Description" aria-label="Description" />
        <select style={styles.input} value={form.priority} onChange={(e) => setForm({ ...form, priority: e.target.value })} aria-label="Priority">
          <option>Low</option><option>Medium</option><option>High</option>
        </select>
        <input style={styles.input} type="datetime-local" value={form.dueDate} onChange={(e) => setForm({ ...form, dueDate: e.target.value })} aria-label="Due date" />
        <select style={styles.input} value={form.status} onChange={(e) => setForm({ ...form, status: e.target.value })} aria-label="Status">
          {STATUSES.map((s) => <option key={s}>{s}</option>)}
        </select>
        <button style={styles.button} type="submit" disabled={creating}>{creating ? 'Adding…' : 'Add task'}</button>
      </form>

      {error ? <p>{error}</p> : null}

      <div style={{ display: 'flex', gap: 8, flexWrap: 'wrap', marginBottom: 16 }}>
        {FILTERS.map((f) => (
          <button key={f} type="button" style={filter === f ? styles.chipActive : styles.chip} onClick={() => setFilter(f)}>
            {f} ({f === 'All' ? tasks.length : tasks.filter((t) => t.status === f).length})
          </button>
        ))}
      </div>

      <section>
        {!loading && visibleTasks.length === 0 ? <p style={styles.muted}>No tasks found.</p> : null}
        {visibleTasks.map((task) => (
          <article key={task._id} style={{ ...styles.card, opacity: task.status === 'Completed' ? 0.75 : 1 }}>
            <div style={{ display: 'flex', justifyContent: 'space-between', gap: 12, flexWrap: 'wrap' }}>
              <strong>{task.title}</strong>
              <span style={styles.badge}>{task.priority || 'Medium'} priority</span>
            </div>
            {task.description ? <p style={{ ...styles.muted, marginBottom: 4 }}>{task.description}</p> : null}
            <p style={{ margin: '4px 0 0' }}>
              <span style={styles.badge}>{task.status || 'To Do'}</span>{' '}
              {task.dueDate ? <span style={styles.muted}>Due {new Date(task.dueDate).toLocaleString()}</span> : <span style={styles.muted}>No due date</span>}
            </p>
            <div style={{ display: 'flex', gap: 6, flexWrap: 'wrap', marginTop: 12 }}>
              {STATUSES.map((s) => (
                <button
                  key={s}
                  type="button"
                  disabled={savingId === task._id}
                  onClick={() => updateStatus(task, s)}
                  style={{ ...styles.smallBtn, ...(task.status === s ? { background: '#0f766e', color: '#fff', borderColor: '#0f766e' } : {}) }}
                >
                  {s}
                </button>
              ))}
            </div>
          </article>
        ))}
      </section>

      <h2 style={styles.sectionTitle}>Requirements</h2>
      <p style={styles.muted}>Client/event requirements for the loaded event.</p>

      <form onSubmit={createRequirement} style={{ display: 'grid', gridTemplateColumns: 'repeat(auto-fit, minmax(190px, 1fr))', gap: 8, marginBottom: 16 }}>
        <input style={styles.input} value={reqForm.title} onChange={(e) => setReqForm({ ...reqForm, title: e.target.value })} placeholder="Requirement title *" aria-label="Requirement title" />
        <input style={styles.input} value={reqForm.category} onChange={(e) => setReqForm({ ...reqForm, category: e.target.value })} placeholder="Category" aria-label="Requirement category" />
        <input style={styles.input} value={reqForm.description} onChange={(e) => setReqForm({ ...reqForm, description: e.target.value })} placeholder="Description" aria-label="Requirement description" />
        <button style={styles.button} type="submit" disabled={reqCreating}>{reqCreating ? 'Adding…' : 'Add requirement'}</button>
      </form>

      <section>
        {!loading && requirements.length === 0 ? <p style={styles.muted}>No requirements found.</p> : null}
        {requirements.map((reqItem) => (
          <article key={reqItem._id} style={{ ...styles.card, opacity: reqItem.status === 'Completed' ? 0.75 : 1 }}>
            <div style={{ display: 'flex', justifyContent: 'space-between', gap: 12, flexWrap: 'wrap' }}>
              <strong>{reqItem.title}</strong>
              <span style={styles.badge}>{reqItem.category || 'General'}</span>
            </div>
            {reqItem.description ? <p style={{ ...styles.muted, marginBottom: 4 }}>{reqItem.description}</p> : null}
            <p style={{ margin: '4px 0 0' }}>
              <span style={styles.badge}>{reqItem.status || 'Pending'}</span>{' '}
              <span style={styles.muted}>Source: {reqItem.source || 'client'}</span>
            </p>
            <div style={{ display: 'flex', gap: 6, flexWrap: 'wrap', marginTop: 12 }}>
              {REQ_STATUSES.map((s) => (
                <button
                  key={s}
                  type="button"
                  disabled={reqSavingId === reqItem._id}
                  onClick={() => updateRequirementStatus(reqItem, s)}
                  style={{ ...styles.smallBtn, ...(reqItem.status === s ? { background: '#0f766e', color: '#fff', borderColor: '#0f766e' } : {}) }}
                >
                  {s}
                </button>
              ))}
            </div>
          </article>
        ))}
      </section>

      <h2 style={styles.sectionTitle}>Notepad</h2>
      <p style={styles.muted}>Internal notes for the loaded event. Saved per event.</p>
      <form onSubmit={saveNotepad} style={{ marginBottom: 8 }}>
        <textarea
          style={{ ...styles.textarea, minHeight: 120 }}
          value={notepad}
          onChange={(e) => { setNotepad(e.target.value); setNotepadSavedAt(''); }}
          placeholder="Write event notes here…"
          aria-label="Event notepad"
        />
        <div style={{ display: 'flex', gap: 8, alignItems: 'center', marginTop: 8 }}>
          <button style={styles.button} type="submit" disabled={!loadedEventId || notepadSaving}>
            {notepadSaving ? 'Saving…' : 'Save notepad'}
          </button>
          {notepadSavedAt ? <span style={styles.muted}>Saved at {notepadSavedAt}</span> : null}
        </div>
      </form>

      <h2 style={styles.sectionTitle}>Templates</h2>
      <p style={styles.muted}>Create a reusable template, then apply it to the loaded event.</p>

      <form onSubmit={createTemplate} style={{ display: 'grid', gridTemplateColumns: 'repeat(auto-fit, minmax(220px, 1fr))', gap: 8, marginBottom: 16 }}>
        <input style={styles.input} value={tplForm.name} onChange={(e) => setTplForm({ ...tplForm, name: e.target.value })} placeholder="Template name *" aria-label="Template name" />
        <input style={styles.input} value={tplForm.eventType} onChange={(e) => setTplForm({ ...tplForm, eventType: e.target.value })} placeholder="Event type" aria-label="Template event type" />
        <textarea style={{ ...styles.textarea, minHeight: 84 }} value={tplForm.checklist} onChange={(e) => setTplForm({ ...tplForm, checklist: e.target.value })} placeholder={"Checklist items — one per line\nExample:\nBook venue\nConfirm catering"} aria-label="Template checklist" />
        <textarea style={{ ...styles.textarea, minHeight: 84 }} value={tplForm.requirements} onChange={(e) => setTplForm({ ...tplForm, requirements: e.target.value })} placeholder={"Requirements — one per line\nExample:\nStage lighting\nPower backup"} aria-label="Template requirements" />
        <button style={styles.button} type="submit" disabled={creatingTemplate}>{creatingTemplate ? 'Creating…' : 'Create template'}</button>
      </form>

      <section>
        {!loading && templates.length === 0 ? <p style={styles.muted}>No templates yet.</p> : null}
        {templates.map((tpl) => (
          <article key={tpl._id} style={styles.card}>
            <div style={{ display: 'flex', justifyContent: 'space-between', gap: 12, flexWrap: 'wrap', alignItems: 'center' }}>
              <div>
                <strong>{tpl.name}</strong>
                <p style={{ ...styles.muted, margin: '4px 0 0' }}>
                  {tpl.eventType || 'General'} · {(tpl.checklist || []).length} checklist items · {(tpl.requirements || []).length} requirements
                </p>
              </div>
              <button style={styles.button} type="button" disabled={!loadedEventId || applyingId === tpl._id} onClick={() => applyTemplate(tpl)}>
                {applyingId === tpl._id ? 'Applying…' : 'Apply'}
              </button>
            </div>
          </article>
        ))}
      </section>
    </main>
  );
}
