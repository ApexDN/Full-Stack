import React, { useEffect, useMemo, useState } from 'react';
import { Link, useParams, useSearchParams } from 'react-router-dom';
import { io } from 'socket.io-client';
import { API_URL, authHeaders, getUser } from '../auth.js';
import EventPicker from '../components/EventPicker.jsx';
import { performerApi } from '../api/performerApi.js';

const SOCKET_URL = import.meta.env.VITE_SOCKET_URL || API_URL.replace(/\/api\/?$/, '');
const HOUR_PX = 64;
const DAY_NAMES = ['SUN', 'MON', 'TUE', 'WED', 'THU', 'FRI', 'SAT'];
const MONTHS = ['JAN', 'FEB', 'MAR', 'APR', 'MAY', 'JUN', 'JUL', 'AUG', 'SEP', 'OCT', 'NOV', 'DEC'];

function pad(n) { return String(n).padStart(2, '0'); }
function fmtTime(d) { return `${pad(d.getHours())}:${pad(d.getMinutes())}`; }
function fmtRange(cue) {
  const s = new Date(cue.startTime);
  const e = new Date(s.getTime() + (Number(cue.durationMin) || 10) * 60000);
  return `${fmtTime(s)} – ${fmtTime(e)}`;
}
function sameDay(a, b) {
  return a.getFullYear() === b.getFullYear() && a.getMonth() === b.getMonth() && a.getDate() === b.getDate();
}
function fmtDuration(ms) {
  const totalSec = Math.max(0, Math.floor(ms / 1000));
  return `${pad(Math.floor(totalSec / 60))}:${pad(totalSec % 60)}`;
}
function reminderBadge(cue, now) {
  const start = new Date(cue.startTime).getTime();
  const mins = Math.round((start - now.getTime()) / 60000);
  if (cue.reminder10SentAt) return { label: 'Auto-Email Sent', cls: 'sent' };
  if (cue.reminder30SentAt) return { label: '30-min Email Sent', cls: 'sent' };
  if (mins <= 10) return { label: `Auto-Email @ ${fmtTime(new Date(start - 10 * 60000))}`, cls: 'armed' };
  if (mins <= 30) return { label: `Auto-Email @ ${fmtTime(new Date(start - 10 * 60000))}`, cls: 'armed' };
  return { label: `Armed · ${fmtTime(new Date(start - 10 * 60000))}`, cls: '' };
}

const NAV = [
  ['Workspace', [
    ['Dashboard', 'dashboard', null],
    ['Event Wizard', 'add_circle', null],
    ['Calendar', 'calendar_month', null],
    ['2D Floor Plan', 'architecture', null]
  ]],
  ['Talent & Stage', [
    ['Performers', 'artist', '/performers'],
    ['Smart Suggestions', 'auto_awesome', '/performers/suggestions'],
    ['Live Stage Console', 'timer', '/console']
  ]],
  ['Operations', [
    ['Tasks & Templates', 'checklist', '/tasks'],
    ['Expenses & P&L', 'receipt_long', '/finance'],
    ['Gate Check-in', 'qr_code_scanner', null],
    ['Notifications', 'notifications', '/notifications']
  ]]
];

export default function LiveConsole() {
  const { eventId: routeEventId } = useParams();
  const [searchParams] = useSearchParams();
  const initialEventId = routeEventId || searchParams.get('eventId') || localStorage.getItem('eventId') || '';
  const user = getUser();
  const [eventId, setEventId] = useState(initialEventId);
  const [loadedEventId, setLoadedEventId] = useState('');
  const [cues, setCues] = useState([]);
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState('');
  const [now, setNow] = useState(new Date());
  const [savingId, setSavingId] = useState('');
  const [sendingId, setSendingId] = useState('');
  const [socketStatus, setSocketStatus] = useState('Offline');
  const [creating, setCreating] = useState(false);
  const [showForm, setShowForm] = useState(false);
  const [view, setView] = useState('week');
  const [weekOffset, setWeekOffset] = useState(0);
  const [form, setForm] = useState({ title: '', performerName: '', performerEmail: '', startTime: '', durationMin: 10, responsible: '' });
  const [performers, setPerformers] = useState([]);
  const [selectedPerformerId, setSelectedPerformerId] = useState('');
  const [draggingId, setDraggingId] = useState('');

  async function loadCues(id = eventId) {
    const cleanId = (id || '').trim();
    if (!cleanId) {
      setError('Enter an event ID first.');
      return;
    }
    localStorage.setItem('eventId', cleanId);
    setLoadedEventId(cleanId);
    setLoading(true);
    setError('');
    try {
      const res = await fetch(`${API_URL}/events/${cleanId}/cues`, { headers: authHeaders() });
      const body = await res.json().catch(() => ({}));
      if (!res.ok || body.success === false) {
        throw new Error(body.message || 'Could not load stage cues');
      }
      setCues(Array.isArray(body.data) ? body.data : []);
    } catch (err) {
      setCues([]);
      setError(err.message);
    } finally {
      setLoading(false);
    }
  }

  async function updateStatus(cue, status) {
    const id = (loadedEventId || eventId).trim();
    if (!id) return;
    setSavingId(cue._id);
    setError('');
    try {
      const res = await fetch(`${API_URL}/events/${id}/cues/${cue._id}/status`, {
        method: 'POST',
        headers: authHeaders({ 'Content-Type': 'application/json' }),
        body: JSON.stringify({ status })
      });
      const body = await res.json().catch(() => ({}));
      if (!res.ok || body.success === false) {
        throw new Error(body.message || 'Could not update status');
      }
      setCues((prev) => prev.map((c) => (c._id === cue._id ? body.data : c)));
    } catch (err) {
      setError(err.message);
    } finally {
      setSavingId('');
    }
  }

  async function sendCueEmail(cue) {
    const id = (loadedEventId || eventId).trim();
    if (!id || !cue) return;
    setSendingId(cue._id);
    setError('');
    try {
      const res = await fetch(`${API_URL}/events/${id}/cues/${cue._id}/send-reminder`, {
        method: 'POST',
        headers: authHeaders({ 'Content-Type': 'application/json' })
      });
      const body = await res.json().catch(() => ({}));
      if (!res.ok || body.success === false) {
        throw new Error(body.message || 'Could not send cue email');
      }
      setCues((prev) => prev.map((c) => (c._id === cue._id ? body.data : c)));
    } catch (err) {
      setError(err.message);
    } finally {
      setSendingId('');
    }
  }

  async function deleteCue(cue) {
    const id = (loadedEventId || eventId).trim();
    if (!id || !cue) return;
    if (!window.confirm(`Delete cue "${cue.title}"?`)) return;
    setError('');
    try {
      const res = await fetch(`${API_URL}/events/${id}/cues/${cue._id}`, {
        method: 'DELETE',
        headers: authHeaders()
      });
      const body = await res.json().catch(() => ({}));
      if (!res.ok || body.success === false) throw new Error(body.message || 'Could not delete cue');
      setCues((prev) => prev.filter((c) => c._id !== cue._id));
    } catch (err) {
      setError(err.message);
    }
  }

  async function handleCueDrop(targetCue) {
    const id = (loadedEventId || eventId).trim();
    if (!id || !draggingId || !targetCue || draggingId === targetCue._id) return;
    const source = cues.find((c) => c._id === draggingId);
    if (!source) { setDraggingId(''); return; }
    const sourceStart = targetCue.startTime;
    const targetStart = source.startTime;
    setError('');
    try {
      const [r1, r2] = await Promise.all([
        fetch(`${API_URL}/events/${id}/cues/${source._id}`, {
          method: 'PUT',
          headers: authHeaders({ 'Content-Type': 'application/json' }),
          body: JSON.stringify({ startTime: sourceStart })
        }),
        fetch(`${API_URL}/events/${id}/cues/${targetCue._id}`, {
          method: 'PUT',
          headers: authHeaders({ 'Content-Type': 'application/json' }),
          body: JSON.stringify({ startTime: targetStart })
        })
      ]);
      const b1 = await r1.json().catch(() => ({}));
      const b2 = await r2.json().catch(() => ({}));
      if (!r1.ok || b1.success === false) throw new Error(b1.message || 'Could not reorder cue');
      if (!r2.ok || b2.success === false) throw new Error(b2.message || 'Could not reorder cue');
      setCues((prev) => prev.map((c) => c._id === b1.data._id ? b1.data : c._id === b2.data._id ? b2.data : c).sort((a, b) => new Date(a.startTime || 0) - new Date(b.startTime || 0)));
    } catch (err) {
      setError(err.message);
    } finally {
      setDraggingId('');
    }
  }

  useEffect(() => {
    let alive = true;
    (async () => {
      try {
        const data = await performerApi.list();
        const list = Array.isArray(data) ? data : (data?.performers || data?.items || []);
        if (alive) setPerformers(list);
      } catch {
        // Performer list is optional; manual entry still works.
      }
    })();
    return () => { alive = false; };
  }, []);

  function pickPerformer(id) {
    setSelectedPerformerId(id);
    const p = performers.find((x) => String(x._id) === String(id));
    if (!p) return;
    setForm((f) => ({
      ...f,
      performerName: p.name || f.performerName,
      performerEmail: (p.contactEmail || '').trim().toLowerCase()
    }));
  }

  async function createCue(e) {
    e.preventDefault();
    const id = (loadedEventId || eventId).trim();
    if (!id) {
      setError('Enter an event ID first.');
      return;
    }
    if (!form.title.trim() || !form.startTime) {
      setError('Cue title and start time are required.');
      return;
    }
    setCreating(true);
    setError('');
    try {
      const res = await fetch(`${API_URL}/events/${id}/cues`, {
        method: 'POST',
        headers: authHeaders({ 'Content-Type': 'application/json' }),
        body: JSON.stringify({
          title: form.title.trim(),
          performerName: form.performerName.trim(),
          performerEmail: form.performerEmail.trim().toLowerCase(),
          startTime: new Date(form.startTime).toISOString(),
          durationMin: Number(form.durationMin) || 10,
          responsible: form.responsible.trim()
        })
      });
      const body = await res.json().catch(() => ({}));
      if (!res.ok || body.success === false) {
        throw new Error(body.message || 'Could not add cue');
      }
      setLoadedEventId(id);
      setCues((prev) => [...prev, body.data].sort((a, b) => new Date(a.startTime || 0) - new Date(b.startTime || 0)));
      setForm({ title: '', performerName: '', performerEmail: '', startTime: '', durationMin: 10, responsible: '' });
      setSelectedPerformerId('');
      setShowForm(false);
    } catch (err) {
      setError(err.message);
    } finally {
      setCreating(false);
    }
  }

  useEffect(() => {
    const timer = setInterval(() => setNow(new Date()), 1000);
    return () => clearInterval(timer);
  }, []);

  useEffect(() => {
    if (!loadedEventId) return undefined;
    const token = localStorage.getItem('token') || '';
    const socket = io(SOCKET_URL, {
      auth: { token },
      transports: ['websocket']
    });
    setSocketStatus('Connecting…');
    socket.on('connect', () => {
      setSocketStatus('Live');
      socket.emit('room:join', { eventId: loadedEventId }, (result) => {
        if (result && result.ok === false) {
          setSocketStatus(`Offline — ${result.error || 'cannot join event room'}`);
        }
      });
    });
    socket.on('disconnect', () => setSocketStatus('Offline'));
    socket.on('connect_error', () => setSocketStatus('Offline — login token needed'));
    socket.on('cue.updated', (payload) => {
      const cue = payload?.cue || payload?.data || payload;
      if (!cue || !cue._id) return;
      if (payload?.eventId && payload.eventId !== loadedEventId) return;
      setCues((prev) => {
        let next;
        if (payload?.action === 'deleted') {
          next = prev.filter((c) => c._id !== cue._id);
        } else if (prev.some((c) => c._id === cue._id)) {
          next = prev.map((c) => (c._id === cue._id ? cue : c));
        } else {
          next = [...prev, cue];
        }
        return next.sort((a, b) => new Date(a.startTime || 0) - new Date(b.startTime || 0));
      });
    });
    return () => {
      socket.emit('room:leave', { eventId: loadedEventId });
      socket.disconnect();
      setSocketStatus('Offline');
    };
  }, [loadedEventId]);

  useEffect(() => {
    if (initialEventId) loadCues(initialEventId);
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, []);

  const nowMs = now.getTime();
  const activeCues = cues.filter((c) => c.startTime && c.status !== 'Cancelled');
  const currentCue = activeCues.find((c) => {
    const s = new Date(c.startTime).getTime();
    const e = s + (Number(c.durationMin) || 10) * 60000;
    return s <= nowMs && nowMs < e && c.status !== 'Completed';
  });
  const upcoming = activeCues
    .filter((c) => new Date(c.startTime).getTime() > nowMs && c.status !== 'Completed')
    .sort((a, b) => new Date(a.startTime) - new Date(b.startTime));
  const nextCue = upcoming[0] || null;

  const { days, gridStart, gridEnd } = useMemo(() => {
    const today = new Date(now.getFullYear(), now.getMonth(), now.getDate());
    const mondayOffset = (today.getDay() + 6) % 7;
    const monday = new Date(today);
    monday.setDate(today.getDate() - mondayOffset + weekOffset * (view === 'day' ? 0 : 7));
    const startDay = view === 'day' ? new Date(today.getTime() + weekOffset * 86400000) : monday;
    const list = Array.from({ length: view === 'day' ? 1 : 7 }, (_, i) => {
      const d = new Date(startDay);
      d.setDate(startDay.getDate() + i);
      return d;
    });
    const startHour = 0;
    const endHour = 24;
    return { days: list, gridStart: startHour, gridEnd: endHour };
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [cues, view, weekOffset, now.getDate()]);

  const rangeLabel = days.length
    ? `${days[0].getDate()} ${MONTHS[days[0].getMonth()]} – ${days[days.length - 1].getDate()} ${MONTHS[days[days.length - 1].getMonth()]} ${days[days.length - 1].getFullYear()}`
    : '';
  const gridHours = Array.from({ length: gridEnd - gridStart }, (_, i) => gridStart + i);
  const gridHeight = gridHours.length * HOUR_PX;
  const lineTop = ((now.getHours() + now.getMinutes() / 60) - gridStart) * HOUR_PX;
  const showLine = lineTop >= 0 && lineTop <= gridHeight && days.some((d) => sameDay(d, now));

  function blockStyle(cue) {
    const s = new Date(cue.startTime);
    const e = new Date(s.getTime() + (Number(cue.durationMin) || 10) * 60000);
    const startH = s.getHours() + s.getMinutes() / 60;
    const durH = Math.max(0.35, (Number(cue.durationMin) || 10) / 60);
    return {
      top: `${Math.max(0, (startH - gridStart) * HOUR_PX)}px`,
      height: `${Math.max(36, durH * HOUR_PX - 6)}px`
    };
  }

  function blockClass(cue) {
    if (currentCue && cue._id === currentCue._id) return 'is-live';
    if (nextCue && cue._id === nextCue._id) return 'is-next';
    if (cue.status === 'Completed') return 'is-done';
    if (cue.status === 'Cancelled') return 'is-cancelled';
    return '';
  }

  const spotlight = currentCue || nextCue;
  const spotlightEnd = spotlight ? new Date(spotlight).getTime() : 0;
  const remainingMs = spotlight && currentCue ? (new Date(currentCue.startTime).getTime() + (Number(currentCue.durationMin) || 10) * 60000) - nowMs : 0;

  return (
    <div className="stitch-root stitch-shell">
      <aside className="stitch-sidebar">
        <div>
          <Link className="stitch-side-brand" to="/">
            <img src="/stitch/live/image_1.png" alt="Marquee Logo" />
            <span>Marquee</span>
          </Link>
          <nav aria-label="Organizer navigation">
            {NAV.map(([group, items]) => (
              <div key={group} className="stitch-nav-group">
                <span className="stitch-nav-title">{group}</span>
                {items.map(([label, icon, to]) => {
                  const active = to === '/console';
                  const content = (
                    <>
                      <span className="material-symbols-outlined">{icon}</span>
                      <span>{label}</span>
                    </>
                  );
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
          <img src="/stitch/live/image_2.png" alt={user?.name || 'Organizer'} />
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
            <strong>Live Stage Console</strong>
          </div>
          <div className="stitch-top-actions">
            <div className="stitch-clock-pill">
              <span className="stitch-dot" />
              <span>{fmtTime(now)}:{pad(now.getSeconds())}</span>
            </div>
            <div className="stitch-armed-pill">
              <span className="material-symbols-outlined" style={{ fontSize: 16 }}>mark_email_read</span>
              <span>Auto-Email Armed (10m) · {socketStatus}</span>
            </div>
            <button
              className="stitch-btn-primary"
              style={{ width: 'auto', marginTop: 0, padding: '8px 20px' }}
              type="button"
              disabled={!nextCue || sendingId === nextCue._id}
              onClick={() => nextCue && sendCueEmail(nextCue)}
            >
              {sendingId ? 'Sending…' : 'Send Cue Email Now'}
            </button>
          </div>
        </header>

        <main className="stitch-content">
          <EventPicker
            value={eventId}
            onChange={setEventId}
            onSelect={(id) => loadCues(id)}
            submitLabel={loading ? 'Loading…' : 'Load cues'}
            className="stitch-pick"
            inputClassName="stitch-input no-icon"
            buttonClassName="stitch-demo-btn"
          />

          {error ? <p className="stitch-error" role="alert" style={{ margin: 0 }}>{error}</p> : null}

          {spotlight ? (
            <section className="stitch-spotlight">
              <div className="stitch-spot-left">
                <img src="/stitch/live/image_3.png" alt={spotlight.performerName || spotlight.title} />
                <div className="min-w-0">
                  <div style={{ display: 'flex', alignItems: 'center', gap: 8, flexWrap: 'wrap' }}>
                    <span className="stitch-onstage">{currentCue ? 'ON STAGE NOW' : 'NEXT UP'}</span>
                    <span className="stitch-spot-time">{fmtRange(spotlight)}</span>
                  </div>
                  <h1 className="stitch-spot-title">{spotlight.performerName ? `${spotlight.performerName} — ${spotlight.title}` : spotlight.title}</h1>
                  <p className="stitch-spot-sub">
                    {spotlight.responsible || 'Stage run sheet'}
                    {nextCue ? <> · Next auto-email fires at <span className="mono">{fmtTime(new Date(new Date(nextCue.startTime).getTime() - 10 * 60000))}</span> for {nextCue.performerName || 'performer'}</> : null}
                  </p>
                </div>
              </div>
              <div className="stitch-spot-right">
                <div>
                  <p className="stitch-countdown-label">Remaining in Set</p>
                  <p className="stitch-countdown">{currentCue ? fmtDuration(remainingMs) : '--:--'}</p>
                </div>
                <button
                  className="stitch-btn-secondary-dark"
                  type="button"
                  disabled={!currentCue || savingId === currentCue._id}
                  onClick={() => currentCue && updateStatus(currentCue, 'Completed')}
                >
                  Mark Set Complete
                </button>
              </div>
            </section>
          ) : (
            <section className="stitch-spotlight">
              <div className="stitch-spot-left">
                <div>
                  <span className="stitch-onstage">RUN SHEET</span>
                  <h1 className="stitch-spot-title">{loadedEventId ? 'No live cue right now' : 'Load an event to start the run sheet'}</h1>
                  <p className="stitch-spot-sub">Pick your event above — cues, countdowns and auto-emails appear here automatically.</p>
                </div>
              </div>
            </section>
          )}

          <div className="anim-stagger stitch-cols">
            <section className="stitch-panel">
              <div className="stitch-cal-head">
                <div style={{ display: 'flex', alignItems: 'center', gap: 12 }}>
                  <span className="stitch-cal-month">{MONTHS[days[0]?.getMonth()]}</span>
                  <div>
                    <h2 className="stitch-cal-title">{rangeLabel}</h2>
                    <p className="stitch-cal-sub">Stage Run Sheet · {view === 'day' ? 'Day View' : 'Week View'}</p>
                  </div>
                </div>
                <div style={{ display: 'flex', alignItems: 'center', gap: 8, flexWrap: 'wrap' }}>
                  <div className="stitch-seg">
                    <button type="button" className={view === 'day' ? 'active' : ''} onClick={() => { setView('day'); setWeekOffset(0); }}>Day</button>
                    <button type="button" className={view === 'week' ? 'active' : ''} onClick={() => { setView('week'); setWeekOffset(0); }}>Week</button>
                  </div>
                  <button type="button" className="stitch-icon-btn" aria-label="Previous" onClick={() => setWeekOffset((v) => v - 1)}><span className="material-symbols-outlined">chevron_left</span></button>
                  <button type="button" className="stitch-icon-btn" style={{ width: 'auto', padding: '0 12px', fontSize: 13 }} onClick={() => setWeekOffset(0)}>Today</button>
                  <button type="button" className="stitch-icon-btn" aria-label="Next" onClick={() => setWeekOffset((v) => v + 1)}><span className="material-symbols-outlined">chevron_right</span></button>
                  <button type="button" className="stitch-icon-btn" aria-label="Add stage cue" onClick={() => setShowForm((v) => !v)}><span className="material-symbols-outlined">add</span></button>
                </div>
              </div>

              <div className="stitch-day-head" style={{ gridTemplateColumns: `60px repeat(${days.length}, minmax(0,1fr))` }}>
                <div className="stitch-day-cell" />
                {days.map((d) => (
                  <div key={d.toISOString()} className={`stitch-day-cell${sameDay(d, now) ? ' today' : ''}`}>
                    <p className="stitch-day-name" style={{ margin: 0 }}>{DAY_NAMES[d.getDay()]}</p>
                    <p className="stitch-day-num" style={{ margin: 0 }}>{pad(d.getDate())}</p>
                  </div>
                ))}
              </div>

              <div className="stitch-grid" style={{ gridTemplateColumns: `60px repeat(${days.length}, minmax(0,1fr))`, height: `${gridHeight}px` }}>
                <div className="stitch-hours">
                  {gridHours.map((h) => <div key={h} className="stitch-hour">{pad(h % 24)}:00</div>)}
                </div>
                {days.map((d) => {
                  const dayCues = activeCues.filter((c) => sameDay(new Date(c.startTime), d));
                  return (
                    <div key={d.toISOString()} className={`stitch-col${sameDay(d, now) ? ' today' : ''}`}>
                      {dayCues.map((cue) => (
                        <button
                          key={cue._id}
                          type="button"
                          draggable
                          onDragStart={() => setDraggingId(cue._id)}
                          onDragOver={(e) => e.preventDefault()}
                          onDrop={(e) => { e.stopPropagation(); handleCueDrop(cue); }}
                          onDragEnd={() => setDraggingId('')}
                          className={`stitch-block ${blockClass(cue)}`}
                          style={{ ...blockStyle(cue), opacity: draggingId === cue._id ? 0.55 : 1, cursor: 'grab' }}
                          title={`${cue.title} · ${cue.status || 'Scheduled'} (drag to reorder)`}
                          onClick={() => updateStatus(cue, cue.status === 'Completed' ? 'In Progress' : 'Completed')}
                        >
                          <div className="t">{fmtRange(cue)}</div>
                          <div className="n">{cue.performerName || cue.title}</div>
                          {cue.responsible ? <div className="n" style={{ color: '#ccc3d8', fontSize: 11 }}>{cue.responsible.toUpperCase()}</div> : null}
                        </button>
                      ))}
                      {sameDay(d, now) && (
                        <div className="stitch-liveline" style={{ top: `${Math.round(lineTop)}px` }}>
                          <span className="pill">{fmtTime(now)}</span>
                          <span className="dot" />
                          <span className="bar" />
                        </div>
                      )}
                    </div>
                  );
                })}
              </div>

              <div className="stitch-cal-foot">
                <span>Drag a cue card to reorder · click block to complete/reopen · delete from cue cards</span>
                <span style={{ fontFamily: 'Geist Mono, monospace' }}>15-min snap</span>
              </div>
            </section>

            <aside className="stitch-rail">
              <section className="stitch-rule">
                <div className="stitch-rule-head">
                  <div className="stitch-rule-title">
                    <span className="material-symbols-outlined">schedule_send</span>
                    <span>Auto-Email Cue Trigger</span>
                  </div>
                  <span className="stitch-active-pill">Active</span>
                </div>
                <p>Automatically emails the performer 30 minutes and 10 minutes before each scheduled slot begins. Use “Send Cue Email Now” for an immediate manual dispatch.</p>
                <div className="stitch-window">
                  <span>Lead Window</span>
                  <span className="mono">T − 30:00 · T − 10:00 min</span>
                </div>
              </section>

              {upcoming.slice(0, 6).map((cue, idx) => {
                const badge = reminderBadge(cue, now);
                const img = idx === 0 ? '/stitch/live/image_4.png' : '/stitch/live/image_5.png';
                return (
                  <article
                    key={cue._id}
                    className={`stitch-approach${idx === 0 ? ' next' : ''}`}
                    draggable
                    onDragStart={() => setDraggingId(cue._id)}
                    onDragOver={(e) => e.preventDefault()}
                    onDrop={() => handleCueDrop(cue)}
                    onDragEnd={() => setDraggingId('')}
                    style={{ opacity: draggingId === cue._id ? 0.55 : 1, cursor: 'grab' }}
                  >
                    <div className="stitch-approach-head">
                      <span className="stitch-approach-time">{fmtTime(new Date(cue.startTime))} · IN {Math.max(0, Math.round((new Date(cue.startTime).getTime() - nowMs) / 60000))} MIN</span>
                      <span className={`stitch-email-badge ${badge.cls}`}>{badge.label}</span>
                    </div>
                    <div className="stitch-approach-main">
                      <img src={img} alt={cue.performerName || cue.title} />
                      <div className="min-w-0">
                        <h4 className="stitch-approach-name">{cue.performerName || cue.title}</h4>
                        <p className="stitch-approach-sub">{cue.title}{cue.performerEmail ? ` · ${cue.performerEmail}` : ''}</p>
                      </div>
                    </div>
                    <div className="stitch-status-row">
                      {['Ready', 'In Progress', 'Completed'].map((s) => (
                        <button
                          key={s}
                          type="button"
                          className={`stitch-demo-btn${cue.status === s ? ' selected' : ''}`}
                          style={cue.status === s ? { borderColor: '#c5fe32', color: '#c5fe32' } : undefined}
                          disabled={savingId === cue._id}
                          onClick={() => updateStatus(cue, s)}
                        >
                          {s}
                        </button>
                      ))}
                      <button
                        type="button"
                        className="stitch-demo-btn"
                        disabled={sendingId === cue._id || !cue.performerEmail}
                        onClick={() => sendCueEmail(cue)}
                      >
                        {sendingId === cue._id ? 'Sending…' : 'Send Email'}
                      </button>
                      <button
                        type="button"
                        className="stitch-demo-btn"
                        style={{ borderColor: '#ba1a1a', color: '#ffb4ab' }}
                        onClick={() => deleteCue(cue)}
                      >
                        Delete
                      </button>
                    </div>
                    {Array.isArray(cue.dispatchLog) && cue.dispatchLog.length > 0 ? (
                      <p className="stitch-approach-sub" style={{ fontSize: 12 }}>
                        Last dispatch: {cue.dispatchLog[cue.dispatchLog.length - 1].type} · {cue.dispatchLog[cue.dispatchLog.length - 1].status}
                        {cue.dispatchLog[cue.dispatchLog.length - 1].sentAt ? ` · ${new Date(cue.dispatchLog[cue.dispatchLog.length - 1].sentAt).toLocaleString()}` : ''}
                      </p>
                    ) : null}
                  </article>
                );
              })}

              {!loading && upcoming.length === 0 ? (
                <section className="stitch-rule">
                  <p style={{ margin: 0 }}>No upcoming cues. Add a cue below — it will appear here with its auto-email badge.</p>
                </section>
              ) : null}
            </aside>
          </div>

          {showForm ? (
            <div style={{ position: 'fixed', inset: 0, background: 'rgba(0,0,0,.55)', display: 'flex', alignItems: 'center', justifyContent: 'center', zIndex: 1200, padding: 16 }} onClick={() => setShowForm(false)}>
              <form onSubmit={createCue} onClick={(e) => e.stopPropagation()} style={{ width: 'min(720px, 100%)', background: '#1a1621', border: '1px solid #4a4455', borderRadius: 16, padding: 24, display: 'grid', gap: 14, boxShadow: '0 20px 60px rgba(0,0,0,.45)' }}>
                <div style={{ display: 'flex', justifyContent: 'space-between', gap: 12, alignItems: 'start' }}>
                  <div>
                    <h3 style={{ margin: 0, color: '#e8dfee', fontSize: 22, fontFamily: 'Outfit, sans-serif' }}>Add Cue / Performer</h3>
                    <p style={{ margin: '6px 0 0', color: '#ccc3d8', fontSize: 13 }}>Add a performer cue to the run sheet. The performer will get an automatic email reminder 30 minutes and 10 minutes before the start time.</p>
                  </div>
                  <button type="button" className="stitch-icon-btn" aria-label="Close" onClick={() => setShowForm(false)}><span className="material-symbols-outlined">close</span></button>
                </div>

                <label style={{ display: 'grid', gap: 6 }}>
                  <span style={{ color: '#e8dfee', fontSize: 13 }}>Cue / Performance title *</span>
                  <input className="stitch-input no-icon" value={form.title} onChange={(e) => setForm({ ...form, title: e.target.value })} placeholder="e.g. Singer performance" aria-label="Cue title" required />
                </label>

                <div style={{ display: 'grid', gridTemplateColumns: 'repeat(auto-fit,minmax(220px,1fr))', gap: 12 }}>
                  <label style={{ display: 'grid', gap: 6 }}>
                    <span style={{ color: '#e8dfee', fontSize: 13 }}>Pick performer (auto-fills)</span>
                    <select className="stitch-input no-icon" value={selectedPerformerId} onChange={(e) => pickPerformer(e.target.value)} aria-label="Pick performer">
                      <option value="">Select performer</option>
                      {performers.map((p) => (
                        <option key={p._id} value={p._id}>{p.name}{p.contactEmail ? '' : ' (no email)'}</option>
                      ))}
                    </select>
                  </label>
                  <label style={{ display: 'grid', gap: 6 }}>
                    <span style={{ color: '#e8dfee', fontSize: 13 }}>Performer name</span>
                    <input className="stitch-input no-icon" value={form.performerName} onChange={(e) => setForm({ ...form, performerName: e.target.value })} placeholder="Performer name" aria-label="Performer name" />
                  </label>
                </div>

                <label style={{ display: 'grid', gap: 6 }}>
                  <span style={{ color: '#e8dfee', fontSize: 13 }}>Performer email (auto reminder)</span>
                  <input className="stitch-input no-icon" type="email" value={form.performerEmail} onChange={(e) => setForm({ ...form, performerEmail: e.target.value })} placeholder="singer@example.com" aria-label="Performer email" />
                  <span style={{ color: '#ccc3d8', fontSize: 12 }}>Example: if the singer comes at 1:30 PM, add the cue time and this email — EventFlow will auto-send reminders at 1:00 PM and 1:20 PM.</span>
                </label>

                <div style={{ display: 'grid', gridTemplateColumns: 'repeat(auto-fit,minmax(180px,1fr))', gap: 12 }}>
                  <label style={{ display: 'grid', gap: 6 }}>
                    <span style={{ color: '#e8dfee', fontSize: 13 }}>Start time *</span>
                    <input className="stitch-input no-icon" type="datetime-local" value={form.startTime} onChange={(e) => setForm({ ...form, startTime: e.target.value })} aria-label="Start time" required />
                  </label>
                  <label style={{ display: 'grid', gap: 6 }}>
                    <span style={{ color: '#e8dfee', fontSize: 13 }}>Duration (minutes)</span>
                    <input className="stitch-input no-icon" type="number" min="1" value={form.durationMin} onChange={(e) => setForm({ ...form, durationMin: e.target.value })} placeholder="10" aria-label="Duration in minutes" />
                  </label>
                  <label style={{ display: 'grid', gap: 6 }}>
                    <span style={{ color: '#e8dfee', fontSize: 13 }}>Responsible</span>
                    <input className="stitch-input no-icon" value={form.responsible} onChange={(e) => setForm({ ...form, responsible: e.target.value })} placeholder="Stage manager" aria-label="Responsible" />
                  </label>
                </div>

                {selectedPerformerId && !form.performerEmail ? (
                  <p style={{ margin: 0, color: '#fbbf24', fontSize: 12 }}>This performer has no contact email — add one so auto reminders can send.</p>
                ) : null}

                <div style={{ display: 'flex', justifyContent: 'flex-end', gap: 10, marginTop: 4 }}>
                  <button type="button" className="stitch-btn-secondary" style={{ marginTop: 0 }} onClick={() => setShowForm(false)}>Cancel</button>
                  <button className="stitch-btn-primary" style={{ marginTop: 0 }} type="submit" disabled={creating}>
                    {creating ? 'Adding…' : 'Add cue'}
                  </button>
                </div>
              </form>
            </div>
          ) : null}

          {!loading && cues.length === 0 ? (
            <p style={{ color: '#ccc3d8', margin: 0 }}>
              {error ? '' : 'No cues loaded yet. Pick an event above, or click + to add your first cue.'}
            </p>
          ) : null}
        </main>
      </div>
    </div>
  );
}
