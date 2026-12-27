import React, { useEffect, useState } from 'react';
import { Link, useParams, useSearchParams } from 'react-router-dom';
import { API_URL, authHeaders, getUser } from '../auth.js';
import EventPicker from '../components/EventPicker.jsx';

const FILTERS = ['All', 'To Do', 'In Progress', 'Blocked', 'Completed'];
const STATUSES = ['To Do', 'In Progress', 'Blocked', 'Completed'];
const REQ_STATUSES = ['Pending', 'Confirmed', 'Completed'];
const SIDEBAR = [
  ['Workspace', [['Dashboard', 'dashboard', null], ['Event Wizard', 'add_circle', null], ['Calendar', 'calendar_month', null], ['2D Floor Plan', 'architecture', null]]],
  ['Talent & Stage', [['Performers', 'artist', '/performers'], ['Smart Suggestions', 'auto_awesome', '/performers/suggestions'], ['Live Stage Console', 'timer', '/console']]],
  ['Operations', [['Tasks & Templates', 'checklist', '/tasks'], ['Expenses & P&L', 'receipt_long', '/finance'], ['Gate Check-in', 'qr_code_scanner', null], ['Notifications', 'notifications', '/notifications']]]
];

function taskBadge(task) {
  if (task.status === 'Completed') return { label: 'Done', cls: 'done' };
  if (task.status === 'Blocked') return { label: 'Action Needed', cls: 'blocked' };
  if (task.status === 'In Progress') return { label: 'In Progress', cls: 'prog' };
  if (task.priority === 'High') return { label: 'High Priority', cls: 'high' };
  if (task.priority === 'Low') return { label: 'Low Priority', cls: 'todo' };
  return { label: 'Medium Priority', cls: 'med' };
}

export default function TasksTemplates() {
  const { eventId: routeEventId } = useParams();
  const [searchParams] = useSearchParams();
  const initialEventId = routeEventId || searchParams.get('eventId') || localStorage.getItem('eventId') || '';
  const user = getUser();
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
  const [showTaskForm, setShowTaskForm] = useState(false);
  const [showTplForm, setShowTplForm] = useState(false);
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
      setShowTaskForm(false);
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

  async function toggleTask(task, checked) {
    await updateStatus(task, checked ? 'Completed' : 'To Do');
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
      const requirementsList = tplForm.requirements
        .split('\n')
        .map((line) => line.trim())
        .filter(Boolean)
        .map((title) => ({ category: 'General', title }));
      const payload = {
        name: tplForm.name.trim(),
        eventType: tplForm.eventType.trim() || 'General',
        checklist,
        requirements: requirementsList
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
      setShowTplForm(false);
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
  const todayStr = new Date().toDateString();
  const dueToday = tasks.filter((t) => t.dueDate && new Date(t.dueDate).toDateString() === todayStr && t.status !== 'Completed').length;
  const blockedCount = tasks.filter((t) => t.status === 'Blocked').length;
  const pendingCount = tasks.filter((t) => t.status === 'To Do').length;
  const progressCount = tasks.filter((t) => t.status === 'In Progress').length;
  const firstBlocked = tasks.find((t) => t.status === 'Blocked');

  return (
    <div className="stitch-root stitch-shell">
      <aside className="stitch-sidebar">
        <div>
          <Link className="stitch-side-brand" to="/">
            <img src="/stitch/tasks/image_1.png" alt="Marquee Logo" />
            <span>Marquee</span>
          </Link>
          <nav aria-label="Organizer navigation">
            {SIDEBAR.map(([group, items]) => (
              <div key={group} className="stitch-nav-group">
                <span className="stitch-nav-title">{group}</span>
                {items.map(([label, icon, to]) => {
                  const active = to === '/tasks';
                  const content = (<><span className="material-symbols-outlined">{icon}</span><span>{label}</span></>);
                  return to ? (
                    <Link key={label} to={to} className={`stitch-nav-item${active ? ' active' : ''}`}>{content}</Link>
                  ) : (
                    <span key={label} className="stitch-nav-item" style={{ opacity: 0.6 }}>{content}</span>
                  );
                })}
              </div>
            ))}
          </nav>
        </div>
        <div className="stitch-side-user">
          <img src="/stitch/tasks/image_2.png" alt={user?.name || 'Organizer'} />
          <div className="min-w-0">
            <p style={{ margin: 0, fontSize: 14, fontWeight: 600 }}>{user?.name || 'Organizer'}</p>
            <p style={{ margin: 0, fontSize: 12, color: '#ccc3d8' }}>{user?.role === 'member' ? 'General User' : user?.role === 'artist' ? 'Artist' : (user?.role || 'User')}</p>
          </div>
        </div>
      </aside>

      <div className="stitch-main">
        <header className="stitch-topbar">
          <div className="stitch-crumb">
            <span>Organizer</span>
            <span className="material-symbols-outlined" style={{ fontSize: 16 }}>chevron_right</span>
            <strong>Tasks &amp; Templates</strong>
          </div>
          <div className="stitch-top-actions">
            <button className="stitch-btn-secondary-dark" type="button" onClick={() => setShowTplForm((v) => !v)}>Import Template</button>
            <button
              className="stitch-btn-primary"
              style={{ width: 'auto', marginTop: 0, padding: '8px 20px' }}
              type="button"
              onClick={() => setShowTaskForm((v) => !v)}
            >
              New Task
            </button>
          </div>
        </header>

        <main className="stitch-content">
          <EventPicker
            value={eventId}
            onChange={setEventId}
            onSelect={(id) => loadAll(id)}
            submitLabel={loading ? 'Loading…' : 'Load'}
            className="stitch-pick"
            inputClassName="stitch-input no-icon"
            buttonClassName="stitch-demo-btn"
          />

          {error ? <p className="stitch-error" role="alert" style={{ margin: 0 }}>{error}</p> : null}

          <section className="stitch-tasks-head">
            <div>
              <h1 className="stitch-tasks-title">Production Checklist &amp; Templates</h1>
              <p className="stitch-tasks-sub">Track deliverables for the loaded event and apply reusable runbook templates.</p>
            </div>
            <div className="stitch-pill-row">
              {FILTERS.map((f) => (
                <button
                  key={f}
                  type="button"
                  className={`stitch-pill-btn${filter === f ? ' active' : ''}`}
                  onClick={() => setFilter(f)}
                >
                  {f === 'All' ? `All (${tasks.length})` : f === 'To Do' ? `Pending (${pendingCount})` : f === 'In Progress' ? `In Progress (${progressCount})` : f === 'Blocked' ? `Blocked (${blockedCount})` : `Completed (${completedCount})`}
                </button>
              ))}
            </div>
          </section>

          <section className="anim-stagger stitch-metrics">
            <article className="stitch-metric">
              <span className="stitch-metric-label">Completion Rate</span>
              <span className="stitch-metric-value" style={{ color: '#c5fe32' }}>{completionRate}%</span>
              <span className="stitch-metric-sub">{completedCount} of {tasks.length} tasks closed</span>
            </article>
            <article className="stitch-metric">
              <span className="stitch-metric-label">Due Today</span>
              <span className="stitch-metric-value">{loading ? '…' : dueToday}</span>
              <span className="stitch-metric-sub" style={{ color: '#d3bbff' }}>
                {tasks.filter((t) => t.priority === 'High' && t.status !== 'Completed').length} high-priority open
              </span>
            </article>
            <article className="stitch-metric">
              <span className="stitch-metric-label">Blocked / Awaiting</span>
              <span className="stitch-metric-value" style={{ color: '#ffb783' }}>{blockedCount}</span>
              <span className="stitch-metric-sub">{firstBlocked ? firstBlocked.title.slice(0, 42) : 'Nothing blocked'}</span>
            </article>
            <article className="stitch-metric">
              <span className="stitch-metric-label">Active Templates</span>
              <span className="stitch-metric-value">{templates.length}</span>
              <span className="stitch-metric-sub">Gala, Summit &amp; Expo kits</span>
            </article>
          </section>

          {showTaskForm ? (
            <form onSubmit={createTask} className="stitch-addform">
              <input className="stitch-dark-input" value={form.title} onChange={(e) => setForm({ ...form, title: e.target.value })} placeholder="Task title *" aria-label="Task title" />
              <input className="stitch-dark-input" value={form.description} onChange={(e) => setForm({ ...form, description: e.target.value })} placeholder="Description" aria-label="Description" />
              <select className="stitch-dark-input" value={form.priority} onChange={(e) => setForm({ ...form, priority: e.target.value })} aria-label="Priority">
                <option>Low</option><option>Medium</option><option>High</option>
              </select>
              <input className="stitch-dark-input" type="datetime-local" value={form.dueDate} onChange={(e) => setForm({ ...form, dueDate: e.target.value })} aria-label="Due date" />
              <select className="stitch-dark-input" value={form.status} onChange={(e) => setForm({ ...form, status: e.target.value })} aria-label="Status">
                {STATUSES.map((s) => <option key={s}>{s}</option>)}
              </select>
              <button className="stitch-btn-primary" style={{ marginTop: 0 }} type="submit" disabled={creating}>{creating ? 'Adding…' : 'Add task'}</button>
            </form>
          ) : null}

          <div className="stitch-task-cols">
            <section className="stitch-task-list">
              <div className="stitch-task-list-head">
                <h2 className="stitch-task-list-title">{loadedEventId ? 'Task List' : 'Task List — load an event first'}</h2>
                <span className="stitch-task-date">{new Date().toLocaleDateString(undefined, { month: 'short', day: '2-digit', year: 'numeric' }).toUpperCase()}</span>
              </div>
              <div>
                {!loading && visibleTasks.length === 0 ? (
                  <p style={{ padding: 16, color: '#ccc3d8', margin: 0 }}>No tasks found{filter !== 'All' ? ` for “${filter}”` : ''}.</p>
                ) : null}
                {visibleTasks.map((task) => {
                  const badge = taskBadge(task);
                  const done = task.status === 'Completed';
                  return (
                    <div key={task._id} className="stitch-task-row" style={{ opacity: done ? 0.85 : 1 }}>
                      <div className="stitch-task-main">
                        <input
                          type="checkbox"
                          className="stitch-task-check"
                          checked={done}
                          disabled={savingId === task._id || !loadedEventId}
                          onChange={(e) => toggleTask(task, e.target.checked)}
                          aria-label={`Mark “${task.title}” complete`}
                        />
                        <div className="min-w-0">
                          <p className={`stitch-task-title${done ? ' done' : ''}`}>{task.title}</p>
                          <p className="stitch-task-meta">
                            {task.description || 'No description'}
                            {task.dueDate ? ` · Due ${new Date(task.dueDate).toLocaleString()}` : ' · No due date'}
                          </p>
                        </div>
                      </div>
                      <div className="stitch-task-side">
                        <span className={`stitch-task-badge ${badge.cls}`}>{badge.label}</span>
                        <div className="stitch-mini-row">
                          {STATUSES.map((s) => (
                            <button
                              key={s}
                              type="button"
                              className={`stitch-demo-btn${task.status === s ? ' selected' : ''}`}
                              style={task.status === s ? { borderColor: '#c5fe32', color: '#c5fe32' } : undefined}
                              disabled={savingId === task._id}
                              onClick={() => updateStatus(task, s)}
                            >
                              {s}
                            </button>
                          ))}
                        </div>
                      </div>
                    </div>
                  );
                })}
              </div>
            </section>

            <aside style={{ display: 'flex', flexDirection: 'column', gap: 16 }}>
              {!loading && templates.length === 0 ? (
                <article className="stitch-tpl-card">
                  <p className="stitch-tpl-desc" style={{ margin: 0 }}>No templates yet. Use “Import Template” above to create your first reusable runbook.</p>
                </article>
              ) : null}
              {templates.map((tpl, idx) => (
                <article key={tpl._id} className="stitch-tpl-card">
                  <div className="stitch-tpl-top">
                    <span className={`stitch-tpl-pill${idx % 2 ? ' alt' : ''}`}>Template</span>
                    <span className="stitch-tpl-count">{(tpl.checklist || []).length} tasks</span>
                  </div>
                  <h3 className="stitch-tpl-name">{tpl.name}</h3>
                  <p className="stitch-tpl-desc">
                    {tpl.eventType || 'General'} · {(tpl.requirements || []).length} requirements
                    {(tpl.checklist || []).length ? ` · e.g. ${(tpl.checklist[0].title || '').slice(0, 48)}` : ''}
                  </p>
                  <button
                    className={idx === 0 ? 'stitch-btn-primary' : 'stitch-btn-secondary-dark'}
                    style={idx === 0 ? { marginTop: 0 } : { width: '100%' }}
                    type="button"
                    disabled={!loadedEventId || applyingId === tpl._id}
                    onClick={() => applyTemplate(tpl)}
                  >
                    {applyingId === tpl._id ? 'Applying…' : 'Apply Template'}
                  </button>
                </article>
              ))}

              {showTplForm ? (
                <form onSubmit={createTemplate} className="stitch-tpl-card">
                  <h3 className="stitch-tpl-name">Create Template</h3>
                  <input className="stitch-dark-input" value={tplForm.name} onChange={(e) => setTplForm({ ...tplForm, name: e.target.value })} placeholder="Template name *" aria-label="Template name" />
                  <input className="stitch-dark-input" value={tplForm.eventType} onChange={(e) => setTplForm({ ...tplForm, eventType: e.target.value })} placeholder="Event type" aria-label="Template event type" />
                  <textarea className="stitch-dark-textarea" style={{ minHeight: 84 }} value={tplForm.checklist} onChange={(e) => setTplForm({ ...tplForm, checklist: e.target.value })} placeholder={'Checklist items — one per line\nExample:\nBook venue\nConfirm catering'} aria-label="Template checklist" />
                  <textarea className="stitch-dark-textarea" style={{ minHeight: 84 }} value={tplForm.requirements} onChange={(e) => setTplForm({ ...tplForm, requirements: e.target.value })} placeholder={'Requirements — one per line\nExample:\nStage lighting\nPower backup'} aria-label="Template requirements" />
                  <button className="stitch-btn-primary" style={{ marginTop: 0 }} type="submit" disabled={creatingTemplate}>
                    {creatingTemplate ? 'Creating…' : 'Create template'}
                  </button>
                </form>
              ) : null}
            </aside>
          </div>

          <section className="stitch-section-panel">
            <h2 className="stitch-section-h">Requirements</h2>
            <p className="stitch-section-sub">Client/event requirements for the loaded event.</p>
            <form onSubmit={createRequirement} className="form-grid" style={{ marginBottom: 16 }}>
              <input className="stitch-dark-input" value={reqForm.title} onChange={(e) => setReqForm({ ...reqForm, title: e.target.value })} placeholder="Requirement title *" aria-label="Requirement title" />
              <input className="stitch-dark-input" value={reqForm.category} onChange={(e) => setReqForm({ ...reqForm, category: e.target.value })} placeholder="Category" aria-label="Requirement category" />
              <input className="stitch-dark-input" value={reqForm.description} onChange={(e) => setReqForm({ ...reqForm, description: e.target.value })} placeholder="Description" aria-label="Requirement description" />
              <button className="stitch-btn-primary" style={{ marginTop: 0 }} type="submit" disabled={reqCreating}>{reqCreating ? 'Adding…' : 'Add requirement'}</button>
            </form>
            <div>
              {!loading && requirements.length === 0 ? <p style={{ color: '#ccc3d8', margin: 0 }}>No requirements found.</p> : null}
              {requirements.map((reqItem) => (
                <div key={reqItem._id} className="stitch-task-row" style={{ paddingLeft: 0, paddingRight: 0, opacity: reqItem.status === 'Completed' ? 0.75 : 1 }}>
                  <div className="stitch-task-main">
                    <div className="min-w-0">
                      <p className={`stitch-task-title${reqItem.status === 'Completed' ? ' done' : ''}`}>{reqItem.title}</p>
                      <p className="stitch-task-meta">
                        {reqItem.description || 'No description'} · Source: {reqItem.source || 'client'}
                      </p>
                    </div>
                  </div>
                  <div className="stitch-task-side">
                    <span className="stitch-task-badge med">{reqItem.category || 'General'} · {reqItem.status || 'Pending'}</span>
                    <div className="stitch-mini-row">
                      {REQ_STATUSES.map((s) => (
                        <button
                          key={s}
                          type="button"
                          className={`stitch-demo-btn${reqItem.status === s ? ' selected' : ''}`}
                          style={reqItem.status === s ? { borderColor: '#c5fe32', color: '#c5fe32' } : undefined}
                          disabled={reqSavingId === reqItem._id}
                          onClick={() => updateRequirementStatus(reqItem, s)}
                        >
                          {s}
                        </button>
                      ))}
                    </div>
                  </div>
                </div>
              ))}
            </div>
          </section>

          <section className="stitch-section-panel">
            <h2 className="stitch-section-h">Notepad</h2>
            <p className="stitch-section-sub">Internal notes for the loaded event. Saved per event.</p>
            <form onSubmit={saveNotepad}>
              <textarea
                className="stitch-dark-textarea"
                style={{ minHeight: 120 }}
                value={notepad}
                onChange={(e) => { setNotepad(e.target.value); setNotepadSavedAt(''); }}
                placeholder="Write event notes here…"
                aria-label="Event notepad"
              />
              <div style={{ display: 'flex', gap: 12, alignItems: 'center', marginTop: 12 }}>
                <button className="stitch-btn-primary" style={{ width: 'auto', marginTop: 0 }} type="submit" disabled={!loadedEventId || notepadSaving}>
                  {notepadSaving ? 'Saving…' : 'Save notepad'}
                </button>
                {notepadSavedAt ? <span style={{ color: '#ccc3d8', fontSize: 13 }}>Saved at {notepadSavedAt}</span> : null}
              </div>
            </form>
          </section>
        </main>
      </div>
    </div>
  );
}
