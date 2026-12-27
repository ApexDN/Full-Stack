// Chamika — shared Stitch layout (sidebar + top bar) for the performer pages,
// matching Dulan's Live Console / Tasks pages.
import React from 'react';
import { Link, useLocation } from 'react-router-dom';
import { getUser } from '../../auth.js';

const SIDEBAR = [
  ['Workspace', [['Dashboard', 'dashboard', null], ['Event Wizard', 'add_circle', null], ['Calendar', 'calendar_month', null], ['2D Floor Plan', 'architecture', null]]],
  ['Talent & Stage', [['Performers', 'artist', '/performers'], ['Smart Suggestions', 'auto_awesome', '/performers/suggestions'], ['Bookings', 'event_available', '/bookings'], ['Live Stage Console', 'timer', '/console']]],
  ['Operations', [['Tasks & Templates', 'checklist', '/tasks'], ['Expenses & P&L', 'receipt_long', '/finance'], ['Gate Check-in', 'qr_code_scanner', null], ['Notifications', 'notifications', '/notifications']]]
];

// Which sidebar item to highlight for the current URL
function activeItem(pathname) {
  if (pathname.includes('performer-suggestions') || pathname === '/performers/suggestions') return '/performers/suggestions';
  if (pathname.endsWith('/bookings')) return '/bookings';
  return '/performers';
}

export default function PerformerShell({ title, actions, children }) {
  const { pathname } = useLocation();
  const user = getUser();
  const current = activeItem(pathname);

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
                  const content = (<><span className="material-symbols-outlined">{icon}</span><span>{label}</span></>);
                  return to ? (
                    <Link key={label} to={to} className={`stitch-nav-item${to === current ? ' active' : ''}`}>{content}</Link>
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
          <div>
            <p style={{ margin: 0, fontSize: 14, fontWeight: 600 }}>{user?.name || 'Organizer'}</p>
            <p style={{ margin: 0, fontSize: 12, color: '#ccc3d8' }}>{user?.role === 'member' ? 'General User' : user?.role === 'artist' ? 'Artist' : user?.role === 'hotel_admin' ? 'Hotel Admin' : (user?.role || 'Not logged in')}</p>
          </div>
        </div>
      </aside>

      <div className="stitch-main">
        <header className="stitch-topbar">
          <div className="stitch-crumb">
            <span>Talent &amp; Stage</span>
            <span className="material-symbols-outlined" style={{ fontSize: 16 }}>chevron_right</span>
            <strong>{title}</strong>
          </div>
          {actions ? <div className="stitch-top-actions">{actions}</div> : null}
        </header>
        <main className="stitch-content">{children}</main>
      </div>
    </div>
  );
}

// Small shared styles for things the Stitch CSS has no class for
export const darkLabel = { display: 'grid', gap: 6, fontSize: 12, fontWeight: 600, color: '#ccc3d8' };
export const primaryBtn = { width: 'auto', marginTop: 0, padding: '8px 20px', color: '#263500', textDecoration: 'none' };
// List row (Dulan's .stitch-task-row is a fixed 6-column grid for the Tasks table, so ours has its own layout)
export const row = {
  display: 'flex', alignItems: 'center', justifyContent: 'space-between', gap: 16,
  padding: '16px 20px', borderBottom: '1px solid #37333d'
};
export const successBox = {
  background: 'rgba(197,254,50,.12)', border: '1px solid #c5fe32', color: '#e8ff8a',
  borderRadius: 8, padding: '10px 12px', fontSize: 13, margin: 0
};
