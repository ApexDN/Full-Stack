import React, { useEffect, useMemo, useState } from 'react';
import { Link } from 'react-router-dom';
import { API_URL, authHeaders, fetchMyEvents, getUser } from '../auth.js';

const money = (n) => `Rs. ${Number(n || 0).toLocaleString()}`;
const fmtDay = (d) => {
  if (!d) return 'No date';
  const dt = new Date(d);
  if (Number.isNaN(dt.getTime())) return String(d);
  return new Intl.DateTimeFormat('en-GB', { day: '2-digit', month: 'short', year: 'numeric' }).format(dt);
};
const fmtTime = (t) => {
  if (!t) return '';
  return t.slice(0, 5);
};
const fmtEventDate = (e) => {
  const day = fmtDay(e.date);
  return e.startTime ? `${day} · ${fmtTime(e.startTime)}` : day;
};
const sameDay = (a, b) => a && b && a.getFullYear() === b.getFullYear() && a.getMonth() === b.getMonth() && a.getDate() === b.getDate();
const idOf = (v) => (v && typeof v === 'object' ? String(v._id || '') : String(v || ''));

function statusBadge(e) {
  if (e.status === 'cancelled') return { label: 'Cancelled', cls: 'bg-dark-error-container text-dark-on-error-container' };
  if (e.status === 'completed') return { label: 'Completed', cls: 'bg-dark-surface-container text-dark-on-surface-variant' };
  const today = new Date();
  const ed = e.date ? new Date(e.date) : null;
  if (e.status === 'published' && ed && sameDay(ed, today)) {
    return { label: 'Live Tonight', cls: 'bg-dark-secondary text-dark-on-secondary' };
  }
  if (e.status === 'published') return { label: 'Confirmed', cls: 'bg-success-container text-on-success-container' };
  return { label: 'In Preparation', cls: 'bg-warning-container text-on-warning-container' };
}

function useCountUp(target, duration = 900) {
  const [value, setValue] = useState(0);
  useEffect(() => {
    if (!target) { setValue(0); return undefined; }
    let raf;
    const t0 = performance.now();
    const tick = (t) => {
      const p = Math.min(1, (t - t0) / duration);
      const eased = 1 - Math.pow(1 - p, 3);
      setValue(Math.round(target * eased));
      if (p < 1) raf = requestAnimationFrame(tick);
    };
    raf = requestAnimationFrame(tick);
    return () => cancelAnimationFrame(raf);
  }, [target, duration]);
  return value;
}

async function getJson(path) {
  const res = await fetch(`${API_URL}${path}`, { headers: authHeaders() });
  const body = await res.json().catch(() => ({}));
  if (!res.ok || body.success === false) return null;
  return body.data;
}

export default function HomeDashboard() {
  const user = getUser();
  const [events, setEvents] = useState([]);
  const [hotels, setHotels] = useState([]);
  const [summaries, setSummaries] = useState({});
  const [expensesByEvent, setExpensesByEvent] = useState({});
  const [allTasks, setAllTasks] = useState([]);
  const [nextCues, setNextCues] = useState([]);
  const [nextCueEventId, setNextCueEventId] = useState('');
  const [notifications, setNotifications] = useState([]);
  const [query, setQuery] = useState('');
  const [loading, setLoading] = useState(Boolean(user));

  useEffect(() => {
    if (!user) return undefined;
    let alive = true;
    (async () => {
      setLoading(true);
      try {
        const [evList, hotelList, notifList] = await Promise.all([
          fetchMyEvents().catch(() => []),
          getJson('/hotels').catch(() => null),
          getJson('/notifications').catch(() => null)
        ]);
        if (!alive) return;
        const evs = Array.isArray(evList) ? evList : [];
        setHotels(Array.isArray(hotelList) ? hotelList : []);
        setNotifications(Array.isArray(notifList) ? notifList : []);

        const sorted = [...evs].sort((a, b) => new Date(a.date || 0) - new Date(b.date || 0));
        const upcoming = sorted.filter((e) => !e.date || new Date(e.date) >= new Date(new Date().toDateString()));
        const tableEvents = (upcoming.length ? upcoming : sorted).slice(0, 6);
        setEvents(tableEvents);

        const topIds = tableEvents.map((e) => e._id);
        const [sumList, expList, taskList] = await Promise.all([
          Promise.all(topIds.map(async (id) => [id, await getJson(`/events/${id}/ticket-summary`).catch(() => null)])),
          Promise.all(topIds.map(async (id) => [id, await getJson(`/events/${id}/expenses`).catch(() => null)])),
          Promise.all(topIds.map(async (id) => [id, await getJson(`/events/${id}/tasks`).catch(() => null)]))
        ]);
        if (!alive) return;
        setSummaries(Object.fromEntries(sumList));
        setExpensesByEvent(Object.fromEntries(expList.map(([id, v]) => [id, Array.isArray(v) ? v.reduce((s, x) => s + Number(x.amount || 0), 0) : 0])));
        setAllTasks(taskList.flatMap(([, v]) => (Array.isArray(v) ? v : [])));

        // Next cues: first table event that has cues
        for (const ev of tableEvents) {
          const cues = await getJson(`/events/${ev._id}/cues`).catch(() => null);
          if (Array.isArray(cues) && cues.length) {
            const now = Date.now();
            const future = cues.filter((c) => new Date(c.startTime).getTime() >= now);
            setNextCues((future.length ? future : cues).slice(0, 2));
            setNextCueEventId(ev._id);
            break;
          }
        }
      } finally {
        if (alive) setLoading(false);
      }
    })();
    return () => { alive = false; };
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, []);

  const hotelById = useMemo(() => Object.fromEntries(hotels.map((h) => [String(h._id), h])), [hotels]);

  const venueOf = (e) => {
    const h = hotelById[idOf(e.venueId)];
    const hall = (h?.halls || []).find((x) => String(x._id) === String(e.hallId));
    return { venue: h?.name || (typeof e.venueId === 'object' ? e.venueId?.name : '') || 'Venue TBC', hall: hall?.name || '' };
  };

  const filtered = useMemo(() => {
    const q = query.trim().toLowerCase();
    if (!q) return events;
    return events.filter((e) => {
      const v = venueOf(e);
      return `${e.title} ${v.venue} ${v.hall}`.toLowerCase().includes(q);
    });
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [events, query, hotels]);

  const totals = useMemo(() => {
    let sold = 0; let capacity = 0; let revenue = 0;
    for (const e of events) {
      const s = summaries[e._id];
      if (s) { sold += s.sold || 0; capacity += (s.sold || 0) + (s.remaining || 0); revenue += s.revenue || 0; }
    }
    const pending = allTasks.filter((t) => t.status !== 'Completed');
    const today = new Date();
    const dueToday = pending.filter((t) => t.dueDate && sameDay(new Date(t.dueDate), today)).length;
    const weekFromNow = Date.now() + 7 * 86400000;
    const liveThisWeek = events.filter((e) => e.status === 'published' && e.date && new Date(e.date) >= new Date(today.toDateString()) && new Date(e.date).getTime() <= weekFromNow).length;
    const prep = events.filter((e) => e.status === 'draft').length;
    const venueCount = new Set(events.map((e) => idOf(e.venueId)).filter(Boolean)).size;
    return { sold, capacity, revenue, pendingCount: pending.length, dueToday, liveThisWeek, prep, venueCount };
  }, [events, summaries, allTasks]);

  const animUpcoming = useCountUp(events.length);
  const animSold = useCountUp(totals.sold);
  const animRevenue = useCountUp(totals.revenue);
  const animPending = useCountUp(totals.pendingCount);

  const pendingTasks = useMemo(() => allTasks
    .filter((t) => t.status !== 'Completed')
    .sort((a, b) => new Date(a.dueDate || '2999-01-01') - new Date(b.dueDate || '2999-01-01'))
    .slice(0, 3), [allTasks]);

  const unread = notifications.filter((n) => !n.read).length;
  const subtitle = user
    ? `${fmtDay(new Date())} · ${events.length} upcoming event${events.length === 1 ? '' : 's'} across ${totals.venueCount} partner hotel${totals.venueCount === 1 ? '' : 's'}`
    : 'Sign in to view your operations overview.';

  const chartRows = events.slice(0, 5).map((e) => ({
    label: (e.title || 'Event').slice(0, 14),
    revenue: summaries[e._id]?.revenue || 0,
    expenses: expensesByEvent[e._id] || 0
  }));
  const chartMax = Math.max(1, ...chartRows.flatMap((r) => [r.revenue, r.expenses].map(Number)));

  function exportCsv() {
    const rows = [['Event', 'Date', 'Venue', 'Hall', 'Status', 'Tickets Sold', 'Capacity', 'Revenue', 'Expenses']];
    for (const e of events) {
      const v = venueOf(e);
      const s = summaries[e._id] || {};
      rows.push([e.title || '', e.date || '', v.venue, v.hall, e.status || '', s.sold || 0, (s.sold || 0) + (s.remaining || 0), s.revenue || 0, expensesByEvent[e._id] || 0]);
    }
    const csv = rows.map((r) => r.map((c) => `"${String(c).replace(/"/g, '""')}"`).join(',')).join('\n');
    const link = document.createElement('a');
    link.href = URL.createObjectURL(new Blob([csv], { type: 'text/csv' }));
    link.download = 'eventflow-summary.csv';
    link.click();
    URL.revokeObjectURL(link.href);
  }

  const floorPlanHref = nextCueEventId ? `/events/${nextCueEventId}/floor-plan` : (events[0]?._id ? `/events/${events[0]._id}/floor-plan` : null);
  const navLink = 'flex items-center gap-3 px-3 py-2 rounded text-dark-on-surface-variant hover:bg-dark-surface-container-low hover:text-dark-on-surface transition-colors duration-state-change';
  const navActive = 'flex items-center gap-3 px-3 py-2 rounded bg-dark-surface-variant text-dark-primary';

  const NavItem = ({ to, icon, label, active }) => (to ? (
    <Link to={to} className={active ? navActive : navLink} style={{ textDecoration: 'none' }}>
      <span className="material-symbols-outlined text-[20px]">{icon}</span>
      <span data-design-text-token={active ? 'label-lg' : 'body-md'} className={`font-body ${active ? 'text-label-lg' : 'text-body-md'}`}>{label}</span>
    </Link>
  ) : (
    <span className={`${navLink} opacity-60`}><span className="material-symbols-outlined text-[20px]">{icon}</span><span className="font-body text-body-md">{label}</span></span>
  ));

  return (
    <div className="stitch-root">
      <div className="h-screen flex overflow-hidden bg-dark-surface ems-shade-bg text-dark-on-surface font-body antialiased">
        <aside className="w-60 shrink-0 sticky top-0 h-screen overflow-y-auto bg-dark-surface-container-lowest border-r border-dark-outline-variant flex-col justify-between p-4 hidden lg:flex" style={{ display: 'flex' }}>
          <div className="flex flex-col gap-6">
            <div className="flex items-center justify-between px-2 pt-1">
              <Link to="/" className="flex items-center gap-2.5 text-dark-on-surface" style={{ textDecoration: 'none' }}>
                <img src="/stitch/login/logo.png" alt="Marquee Logo" className="w-8 h-8 object-contain" />
                <span data-design-text-token="headline-md" className="font-headline text-headline-md text-dark-on-surface">Marquee</span>
              </Link>
            </div>
            <nav aria-label="Organizer navigation" className="flex flex-col gap-5">
              <div className="flex flex-col gap-1">
                <span data-design-text-token="label-sm" className="px-3 pb-1 font-body text-label-sm text-dark-on-surface-variant uppercase tracking-wider">Workspace</span>
                <NavItem to="/" icon="dashboard" label="Dashboard" active />
                <NavItem to="/events/new" icon="add_circle" label="Event Wizard" />
                <NavItem to="/calendar" icon="calendar_month" label="Calendar" />
                <NavItem to={floorPlanHref} icon="architecture" label="2D Floor Plan" />
              </div>
              <div className="flex flex-col gap-1">
                <span data-design-text-token="label-sm" className="px-3 pb-1 font-body text-label-sm text-dark-on-surface-variant uppercase tracking-wider">Talent &amp; Stage</span>
                <NavItem to="/performers" icon="artist" label="Performers" />
                <NavItem to="/performers/suggestions" icon="auto_awesome" label="Smart Suggestions" />
                <NavItem to="/console" icon="timer" label="Live Stage Console" />
              </div>
              <div className="flex flex-col gap-1">
                <span data-design-text-token="label-sm" className="px-3 pb-1 font-body text-label-sm text-dark-on-surface-variant uppercase tracking-wider">Operations</span>
                <NavItem to="/tasks" icon="checklist" label="Tasks & Templates" />
                <NavItem to="/finance" icon="receipt_long" label="Expenses & P&L" />
                <NavItem to="/checkin" icon="qr_code_scanner" label="Gate Check-in" />
                <Link to="/notifications" className={`${navLink} justify-between`} style={{ textDecoration: 'none' }}>
                  <span className="flex items-center gap-3">
                    <span className="material-symbols-outlined text-[20px]">notifications</span>
                    <span className="font-body text-body-md">Notifications</span>
                  </span>
                  {unread > 0 ? (
                    <span data-component-id="badge-numeric" data-component-type="badge" data-component-variant="numeric" className="inline-flex items-center justify-center min-w-[20px] h-5 px-1.5 rounded-full bg-dark-secondary text-dark-on-secondary tabular-nums">
                      <span data-design-text-token="label-sm" className="font-body text-label-sm">{unread}</span>
                    </span>
                  ) : null}
                </Link>
              </div>
            </nav>
          </div>
          <div className="pt-4 border-t border-dark-outline-variant flex items-center gap-3 px-2">
            <img src="/stitch/home/avatar.png" alt={user?.name || 'Organizer'} className="w-9 h-9 rounded-full object-cover border border-dark-outline-variant" />
            <div className="min-w-0">
              <p data-design-text-token="label-md" className="font-body text-label-md text-dark-on-surface" style={{ margin: 0 }}>{user?.name || 'Guest'}</p>
              <p data-design-text-token="body-sm" className="font-body text-body-sm text-dark-on-surface-variant" style={{ margin: 0 }}>{user ? (user.role === 'organizer' ? 'Lead Producer' : user.role) : 'Not signed in'}</p>
            </div>
          </div>
        </aside>

        <div className="home-main-scroll flex-1 min-w-0 flex flex-col h-screen overflow-y-auto">
          <header className="sticky top-0 z-20 bg-dark-surface-container-lowest border-b border-dark-outline-variant px-6 h-16 flex items-center justify-between gap-4">
            <div className="flex items-center gap-2 text-dark-on-surface-variant">
              <span data-design-text-token="body-sm" className="font-body text-body-sm">Organizer</span>
              <span className="material-symbols-outlined text-[16px]">chevron_right</span>
              <span data-design-text-token="label-lg" className="font-body text-label-lg text-dark-on-surface">Dashboard</span>
            </div>
            <div className="flex items-center gap-3">
              <div className="relative w-72 hidden md:block">
                <span aria-hidden="true" className="material-symbols-outlined absolute left-3 top-1/2 -translate-y-1/2 text-dark-on-surface-variant text-[18px]">search</span>
                <input type="search" value={query} onChange={(e) => setQuery(e.target.value)} placeholder="Search events, venues, performers..." className="w-full pl-9 pr-3.5 py-2 rounded bg-dark-surface-container-low border border-dark-outline-variant text-body-sm text-dark-on-surface placeholder:text-dark-on-surface-variant focus:outline-none focus:border-dark-primary focus:ring-1 focus:ring-dark-primary" style={{ borderStyle: 'solid', borderWidth: 1 }} />
              </div>
              {user ? (
                <Link to="/events/new" data-component-id="button-with-icon" data-component-type="button" data-component-variant="with-icon" className="inline-flex items-center justify-center gap-2 px-5 py-2 rounded-full ems-btn-primary text-dark-on-secondary transition-colors duration-state-change cursor-pointer border-0" style={{ textDecoration: 'none' }}>
                  <span className="material-symbols-outlined text-[18px]" aria-hidden="true">add</span>
                  <span data-design-text-token="label-lg" className="font-body text-label-lg">Create Event</span>
                </Link>
              ) : (
                <Link to="/login" className="inline-flex items-center justify-center gap-2 px-5 py-2 rounded-full ems-btn-primary text-dark-on-secondary cursor-pointer border-0" style={{ textDecoration: 'none' }}>
                  <span data-design-text-token="label-lg" className="font-body text-label-lg">Log in</span>
                </Link>
              )}
            </div>
          </header>

          <main className="p-6 max-w-7xl w-full mx-auto flex flex-col gap-6">
            <div className="flex flex-wrap items-center justify-between gap-4">
              <div>
                <h1 data-design-text-token="headline-lg" className="font-headline text-headline-lg text-dark-on-surface" style={{ margin: 0 }}>Operations Overview</h1>
                <p data-design-text-token="body-md" className="font-body text-body-md text-dark-on-surface-variant" style={{ margin: '4px 0 0' }}>{subtitle}</p>
              </div>
              <div className="flex items-center gap-2">
                <button type="button" onClick={exportCsv} disabled={!events.length} className="inline-flex items-center gap-2 px-4 py-2 rounded-full bg-dark-surface-container-lowest text-dark-on-surface border border-dark-outline-variant hover:bg-dark-surface-container-low transition-colors duration-state-change cursor-pointer disabled:opacity-50" style={{ borderStyle: 'solid', borderWidth: 1 }}>
                  <span className="material-symbols-outlined text-[18px]">download</span>
                  <span data-design-text-token="label-md" className="font-body text-label-md">Export Summary</span>
                </button>
              </div>
            </div>

            <section aria-label="Key metrics" className="anim-stagger grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-4 items-stretch">
              <article className="bg-dark-surface-container-lowest border border-dark-outline-variant rounded-lg p-5 flex flex-col gap-2 h-full">
                <header className="flex items-center justify-between gap-2">
                  <h2 data-design-text-token="label-md" className="font-body text-label-md text-dark-on-surface-variant" style={{ margin: 0 }}>Upcoming Events</h2>
                  <span className="material-symbols-outlined text-dark-primary text-[20px]">event</span>
                </header>
                <p data-design-text-token="headline-lg" className="font-headline text-headline-lg text-dark-on-surface tabular-nums" style={{ margin: 0 }}>{loading ? '—' : animUpcoming}</p>
                <p data-design-text-token="body-sm" className="font-body text-body-sm text-dark-on-surface-variant" style={{ margin: 0 }}>{totals.liveThisWeek} live this week · {totals.prep} in prep</p>
              </article>
              <article className="bg-dark-surface-container-lowest border border-dark-outline-variant rounded-lg p-5 flex flex-col gap-2 h-full">
                <header className="flex items-center justify-between gap-2">
                  <h2 data-design-text-token="label-md" className="font-body text-label-md text-dark-on-surface-variant" style={{ margin: 0 }}>Tickets Sold</h2>
                  <span className="material-symbols-outlined text-dark-primary text-[20px]">confirmation_number</span>
                </header>
                <p data-design-text-token="headline-lg" className="font-headline text-headline-lg text-dark-on-surface tabular-nums" style={{ margin: 0 }}>{animSold.toLocaleString()}</p>
                <p data-design-text-token="body-sm" className="font-body text-body-sm text-dark-secondary" style={{ margin: 0 }}>{totals.capacity ? `${((totals.sold / totals.capacity) * 100).toFixed(1)}% of total capacity` : 'No ticket tiers yet'}</p>
              </article>
              <article className="bg-dark-surface-container-lowest border border-dark-outline-variant rounded-lg p-5 flex flex-col gap-2 h-full">
                <header className="flex items-center justify-between gap-2">
                  <h2 data-design-text-token="label-md" className="font-body text-label-md text-dark-on-surface-variant" style={{ margin: 0 }}>Gross Revenue</h2>
                  <span className="material-symbols-outlined text-dark-primary text-[20px]">payments</span>
                </header>
                <p data-design-text-token="headline-lg" className="font-headline text-headline-lg text-dark-on-surface tabular-nums" style={{ margin: 0 }}>{money(animRevenue)}</p>
                <p data-design-text-token="body-sm" className="font-body text-body-sm text-dark-secondary" style={{ margin: 0 }}>Across your upcoming events</p>
              </article>
              <article className="bg-dark-surface-container-lowest border border-dark-outline-variant rounded-lg p-5 flex flex-col gap-2 h-full">
                <header className="flex items-center justify-between gap-2">
                  <h2 data-design-text-token="label-md" className="font-body text-label-md text-dark-on-surface-variant" style={{ margin: 0 }}>Pending Tasks</h2>
                  <span className="material-symbols-outlined text-dark-tertiary text-[20px]">pending_actions</span>
                </header>
                <p data-design-text-token="headline-lg" className="font-headline text-headline-lg text-dark-on-surface tabular-nums" style={{ margin: 0 }}>{animPending}</p>
                <p data-design-text-token="body-sm" className="font-body text-body-sm text-dark-tertiary" style={{ margin: 0 }}>{totals.dueToday} due today</p>
              </article>
            </section>

            <div className="grid grid-cols-1 lg:grid-cols-12 gap-6 items-start">
              <div className="anim-stagger lg:col-span-8 flex flex-col gap-6">
                <section className="flex flex-col gap-3">
                  <div className="flex items-center justify-between">
                    <h2 data-design-text-token="title-lg" className="font-body text-title-lg text-dark-on-surface" style={{ margin: 0 }}>Upcoming Events</h2>
                    <Link to="/calendar" className="text-label-md text-dark-primary hover:underline" style={{ textDecoration: 'none' }}>Open Calendar View</Link>
                  </div>
                  <div className="bg-dark-surface-container-lowest border border-dark-outline-variant rounded-lg overflow-hidden">
                    <table className="w-full text-left border-collapse">
                      <thead className="bg-dark-surface-container-low border-b border-dark-outline-variant">
                        <tr>
                          <th scope="col" className="px-5 py-3 text-dark-on-surface-variant"><span data-design-text-token="label-md" className="font-body text-label-md">Event &amp; Date</span></th>
                          <th scope="col" className="px-5 py-3 text-dark-on-surface-variant"><span data-design-text-token="label-md" className="font-body text-label-md">Venue &amp; Hall</span></th>
                          <th scope="col" className="px-5 py-3 text-dark-on-surface-variant text-right"><span data-design-text-token="label-md" className="font-body text-label-md">Tickets</span></th>
                          <th scope="col" className="px-5 py-3 text-dark-on-surface-variant"><span data-design-text-token="label-md" className="font-body text-label-md">Status</span></th>
                        </tr>
                      </thead>
                      <tbody className="divide-y divide-dark-outline-variant">
                        {loading ? (
                          <tr><td colSpan="4" className="px-5 py-4">
                            <div className="anim-shimmer" style={{ height: 18, marginBottom: 10 }}>Loading events row placeholder text</div>
                            <div className="anim-shimmer" style={{ height: 18, marginBottom: 10 }}>Loading events row placeholder text</div>
                            <div className="anim-shimmer" style={{ height: 18 }}>Loading events row placeholder text</div>
                          </td></tr>
                        ) : null}
                        {filtered.map((e) => {
                          const v = venueOf(e);
                          const s = summaries[e._id] || {};
                          const b = statusBadge(e);
                          return (
                            <tr key={e._id} className="hover:bg-dark-surface-container-low transition-colors duration-state-change">
                              <td className="px-5 py-3.5">
                                <p data-design-text-token="title-md" className="font-body text-title-md text-dark-on-surface" style={{ margin: 0 }}>{e.title}</p>
                                <p data-design-text-token="body-sm" className="font-body text-body-sm text-dark-on-surface-variant tabular-nums" style={{ margin: 0 }}>{fmtEventDate(e)}</p>
                              </td>
                              <td className="px-5 py-3.5">
                                <p data-design-text-token="body-md" className="font-body text-body-md text-dark-on-surface" style={{ margin: 0 }}>{v.venue}</p>
                                <p data-design-text-token="body-sm" className="font-body text-body-sm text-dark-on-surface-variant" style={{ margin: 0 }}>{v.hall || '—'}</p>
                              </td>
                              <td className="px-5 py-3.5 text-right tabular-nums">
                                <span data-design-text-token="mono-md" className="font-mono text-mono-md text-dark-on-surface">{s.sold || 0} / {(s.sold || 0) + (s.remaining || 0)}</span>
                              </td>
                              <td className="px-5 py-3.5">
                                <span className={`inline-flex items-center px-2.5 py-1 rounded-full ${b.cls}`}><span data-design-text-token="label-sm" className="font-body text-label-sm">{b.label}</span></span>
                              </td>
                            </tr>
                          );
                        })}
                        {!filtered.length ? (
                          <tr><td colSpan="4" className="px-5 py-8 text-center text-body-sm text-dark-on-surface-variant">{user ? (query ? 'No events match your search.' : 'No upcoming events yet — create your first event.') : 'Log in to view your events.'}</td></tr>
                        ) : null}
                      </tbody>
                    </table>
                  </div>
                </section>

                <section className="bg-dark-surface-container-lowest border border-dark-outline-variant rounded-lg p-6 flex flex-col gap-5">
                  <div className="flex flex-wrap items-center justify-between gap-4">
                    <div>
                      <h2 data-design-text-token="title-lg" className="font-body text-title-lg text-dark-on-surface" style={{ margin: 0 }}>Ticket Revenue vs Event Expenses</h2>
                      <p data-design-text-token="body-sm" className="font-body text-body-sm text-dark-on-surface-variant" style={{ margin: 0 }}>Real totals across your upcoming events</p>
                    </div>
                    <div className="flex items-center gap-4">
                      <span className="inline-flex items-center gap-1.5 text-label-sm text-dark-on-surface-variant"><span className="w-3 h-3 rounded-sm bg-dark-primary inline-block"></span> Revenue</span>
                      <span className="inline-flex items-center gap-1.5 text-label-sm text-dark-on-surface-variant"><span className="w-3 h-3 rounded-sm bg-dark-outline-variant inline-block"></span> Expenses</span>
                    </div>
                  </div>
                  {chartRows.length ? (
                    <div className="grid grid-cols-5 gap-4 items-end h-44 pt-4 border-b border-dark-outline-variant pb-2">
                      {chartRows.map((r) => (
                        <div key={r.label} className="flex flex-col items-center gap-2 h-full justify-end">
                          <div className="w-full flex items-end justify-center gap-1.5 h-32">
                            <div className="w-5 bg-dark-primary rounded-t" style={{ height: `${Math.max(4, (r.revenue / chartMax) * 100)}%` }} title={`${r.label} Revenue: ${money(r.revenue)}`}></div>
                            <div className="w-5 bg-dark-outline-variant rounded-t" style={{ height: `${Math.max(4, (r.expenses / chartMax) * 100)}%` }} title={`${r.label} Expenses: ${money(r.expenses)}`}></div>
                          </div>
                          <span data-design-text-token="mono-sm" className="font-mono text-mono-sm text-dark-on-surface-variant">{r.label}</span>
                        </div>
                      ))}
                    </div>
                  ) : (
                    <p className="text-body-sm text-dark-on-surface-variant" style={{ margin: 0 }}>No event revenue or expenses yet.</p>
                  )}
                </section>
              </div>

              <div className="anim-stagger lg:col-span-4 flex flex-col gap-6">
                <section className="bg-dark-surface-container-lowest border border-dark-outline-variant rounded-lg p-5 flex flex-col gap-4">
                  <div className="flex items-center justify-between gap-2">
                    <div className="flex items-center gap-2">
                      <span className="w-2.5 h-2.5 rounded-full bg-dark-secondary inline-block"></span>
                      <h2 data-design-text-token="title-md" className="font-body text-title-md text-dark-on-surface" style={{ margin: 0 }}>Next Stage Cues</h2>
                    </div>
                    <span data-design-text-token="mono-sm" className="font-mono text-mono-sm text-dark-on-surface-variant tabular-nums">Tonight</span>
                  </div>
                  <div className="flex flex-col gap-3">
                    {nextCues.length ? nextCues.map((c, i) => {
                      const last = (c.dispatchLog || []).slice(-1)[0];
                      return (
                        <div key={c._id} className="p-3.5 rounded-md bg-dark-surface-container-low border border-dark-outline-variant flex flex-col gap-1">
                          <div className="flex items-center justify-between gap-2">
                            <span data-design-text-token="label-md" className="font-body text-label-md text-dark-on-surface">{c.title}</span>
                            <span data-design-text-token="mono-sm" className={`font-mono text-mono-sm tabular-nums ${i === 0 ? 'text-dark-secondary' : 'text-dark-primary'}`}>{fmtTime(new Date(c.startTime).toTimeString().slice(0, 5))}</span>
                          </div>
                          <p data-design-text-token="body-sm" className="font-body text-body-sm text-dark-on-surface-variant" style={{ margin: 0 }}>{last ? `${last.type} reminder ${last.status}` : `${c.performerName || 'Performer'} · ${c.status}`}</p>
                        </div>
                      );
                    }) : <p className="text-body-sm text-dark-on-surface-variant" style={{ margin: 0 }}>No upcoming cues.</p>}
                  </div>
                  <Link to={nextCueEventId ? `/events/${nextCueEventId}/console` : '/console'} className="w-full py-2.5 rounded-full ems-btn-primary text-dark-on-secondary text-center transition-colors duration-state-change" style={{ textDecoration: 'none' }}>
                    <span data-design-text-token="label-md" className="font-body text-label-md">Open Live Stage Console</span>
                  </Link>
                </section>

                <section className="bg-dark-surface-container-lowest border border-dark-outline-variant rounded-lg p-5 flex flex-col gap-4">
                  <div className="flex items-center justify-between">
                    <h2 data-design-text-token="title-md" className="font-body text-title-md text-dark-on-surface" style={{ margin: 0 }}>Pending Tasks</h2>
                    <Link to="/tasks" className="text-label-md text-dark-primary hover:underline" style={{ textDecoration: 'none' }}>View All</Link>
                  </div>
                  {pendingTasks.length ? (
                    <ul className="flex flex-col gap-3" style={{ listStyle: 'none', margin: 0, padding: 0 }}>
                      {pendingTasks.map((t) => (
                        <li key={t._id} className="flex items-start justify-between gap-3 pb-3 border-b border-dark-outline-variant">
                          <div>
                            <p data-design-text-token="body-md" className="font-body text-body-md text-dark-on-surface text-balance" style={{ margin: 0 }}>{t.title}</p>
                            <p data-design-text-token="body-sm" className="font-body text-body-sm text-dark-on-surface-variant" style={{ margin: 0 }}>{t.dueDate ? `Due ${fmtDay(t.dueDate)}` : 'No due date'} · {t.status}</p>
                          </div>
                          <span className={`px-2 py-0.5 rounded-full text-label-sm ${t.priority === 'High' ? 'bg-dark-error-container text-dark-on-error-container' : t.priority === 'Medium' ? 'bg-warning-container text-on-warning-container' : 'bg-dark-surface-container text-dark-on-surface-variant'}`}>{t.priority || 'Normal'}</span>
                        </li>
                      ))}
                    </ul>
                  ) : <p className="text-body-sm text-dark-on-surface-variant" style={{ margin: 0 }}>No pending tasks.</p>}
                </section>

                <section className="bg-dark-surface-container-lowest border border-dark-outline-variant rounded-lg p-5 flex flex-col gap-3">
                  <div className="flex items-center justify-between">
                    <h2 data-design-text-token="title-md" className="font-body text-title-md text-dark-on-surface" style={{ margin: 0 }}>Activity Feed</h2>
                    <span data-design-text-token="label-sm" className="font-body text-label-sm text-dark-on-surface-variant">Real-time</span>
                  </div>
                  <div className="flex flex-col gap-3">
                    {notifications.slice(0, 3).map((n) => (
                      <div key={n._id} className="flex items-start gap-2.5">
                        <span className={`material-symbols-outlined text-[18px] mt-0.5 ${n.type === 'cue-reminder' ? 'text-dark-secondary' : n.type === 'expense' ? 'text-dark-primary' : 'text-success'}`}>{n.type === 'cue-reminder' ? 'mail' : n.type === 'expense' ? 'receipt_long' : 'check_circle'}</span>
                        <div>
                          <p data-design-text-token="body-sm" className="font-body text-body-sm text-dark-on-surface text-balance" style={{ margin: 0 }}>{n.message}</p>
                          <span data-design-text-token="mono-sm" className="font-mono text-mono-sm text-dark-on-surface-variant">{n.createdAt ? fmtDay(n.createdAt) : ''}</span>
                        </div>
                      </div>
                    ))}
                    {!notifications.length ? <p className="text-body-sm text-dark-on-surface-variant" style={{ margin: 0 }}>No activity yet.</p> : null}
                  </div>
                </section>
              </div>
            </div>
          </main>
        </div>
      </div>
    </div>
  );
}
