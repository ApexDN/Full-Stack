import React, { useEffect, useState } from 'react';
import { Link, NavLink, Outlet, useLocation, useNavigate, useParams } from 'react-router-dom';
import { getUser } from '../auth.js';

const DEMO_EVENT = '665a1f2b8c9d4e0012345001';

function buildNav(eventId, role) {
  const eid = eventId || DEMO_EVENT;
  if (role === 'artist') {
    return [
      { group: 'Artist Workspace', items: [
        { label: 'My Requests', icon: 'inbox', to: '/artist/requests' },
        { label: 'My Bookings', icon: 'event_available', to: '/bookings' },
        { label: 'Performer Catalogue', icon: 'artist', to: '/performers' },
        { label: 'Notifications', icon: 'notifications', to: '/notifications' },
        { label: 'Account Settings', icon: 'settings', to: '/profile' },
      ]},
    ];
  }
  if (role === 'hotel_admin') {
    return [
      { group: 'Hotel Operations', items: [
        { label: 'Hotel Dashboard', icon: 'dashboard', to: '/hotel-admin', end: true },
        { label: 'Hotel Management', icon: 'domain', to: '/hotel-admin/hotel' },
        { label: 'Menus', icon: 'restaurant_menu', to: '/hotel-admin/menus' },
        { label: 'Floor Plan', icon: 'architecture', to: `/events/${eid}/floor-plan` },
        { label: 'Event Report', icon: 'summarize', to: `/events/${eid}/report` },
        { label: 'Notifications', icon: 'notifications', to: '/notifications' },
        { label: 'Account Settings', icon: 'settings', to: '/profile' },
      ]},
    ];
  }
  // General User / platform admin
  return [
    { group: 'Workspace', items: [
      { label: 'Dashboard', icon: 'dashboard', to: '/', end: true },
      { label: 'Create Event', icon: 'add_circle', to: '/events/new' },
      { label: 'Live Console', icon: 'timer', to: `/events/${eid}/console` },
      { label: 'Tasks & Templates', icon: 'checklist', to: `/events/${eid}/tasks` },
      { label: 'Floor Plan', icon: 'architecture', to: `/events/${eid}/floor-plan` },
    ]},
    { group: 'Talent & Stage', items: [
      { label: 'Performers', icon: 'artist', to: '/performers' },
      { label: 'Smart Suggestions', icon: 'auto_awesome', to: '/performers/suggestions' },
      { label: 'Bookings', icon: 'event_available', to: '/bookings' },
    ]},
    { group: 'Operations', items: [
      { label: 'My Tickets', icon: 'confirmation_number', to: '/my-tickets' },
      { label: 'Gate Check-in', icon: 'qr_code_scanner', to: '/checkin' },
      { label: 'Expenses & P&L', icon: 'receipt_long', to: '/finance' },
      { label: 'Notifications', icon: 'notifications', to: '/notifications' },
      { label: 'Account Settings', icon: 'settings', to: '/profile' },
    ]},
  ];
}

function roleLabel(role) {
  if (role === 'member') return 'General User';
  if (role === 'artist') return 'Artist';
  if (role === 'hotel_admin') return 'Hotel Admin';
  if (role === 'platform_admin') return 'Platform Admin';
  return role || 'Guest';
}

function isActivePath(pathname, to, end) {
  if (end) return pathname === to;
  if (to === '/') return pathname === '/';
  if (to.includes('/console')) return pathname === '/console' || /\/events\/[^/]+\/console$/.test(pathname);
  if (to.includes('/tasks')) return pathname === '/tasks' || /\/events\/[^/]+\/tasks$/.test(pathname);
  if (to.includes('/floor-plan')) return pathname.includes('/floor-plan') || pathname.includes('/halls/');
  if (to.includes('/report')) return pathname.includes('/report');
  return pathname === to || pathname.startsWith(to + '/');
}

export default function GlobalShell() {
  const navigate = useNavigate();
  const location = useLocation();
  const params = useParams();
  const [user, setUser] = useState(getUser);

  useEffect(() => {
    const sync = () => setUser(getUser());
    window.addEventListener('storage', sync);
    window.addEventListener('auth-changed', sync);
    return () => {
      window.removeEventListener('storage', sync);
      window.removeEventListener('auth-changed', sync);
    };
  }, []);

  function logout() {
    localStorage.removeItem('token');
    localStorage.removeItem('user');
    setUser(null);
    window.dispatchEvent(new Event('auth-changed'));
    navigate('/login');
  }

  const role = user?.role || 'member';
  const path = location.pathname;
  const nav = buildNav(params.eventId, role);

  return (
    <div className="stitch-root stitch-shell global-shell">
      <aside className="stitch-sidebar">
        <div>
          <Link className="stitch-side-brand" to={role === 'hotel_admin' ? '/hotel-admin' : (role === 'artist' ? '/artist/requests' : '/')}>
            <img src="/stitch/login/logo.png" alt="Marquee Logo" />
            <span>Marquee</span>
          </Link>

          <nav aria-label="Main navigation">
            {nav.map((section) => (
              <div key={section.group} className="stitch-nav-group">
                <span className="stitch-nav-title">{section.group}</span>
                {section.items.map((it) => (
                  <NavLink
                    key={it.to + it.label}
                    to={it.to}
                    className={() => `stitch-nav-item${isActivePath(path, it.to, it.end) ? ' active' : ''}`}
                    end={it.end}
                  >
                    <span className="material-symbols-outlined">{it.icon}</span>
                    <span>{it.label}</span>
                  </NavLink>
                ))}
              </div>
            ))}
          </nav>
        </div>

        <div className="stitch-side-user" style={{ gap: 10 }}>
          <div style={{ minWidth: 0, flex: 1 }}>
            <p style={{ margin: 0, fontSize: 14, fontWeight: 600, whiteSpace: 'nowrap', overflow: 'hidden', textOverflow: 'ellipsis' }}>{user?.name || 'Guest'}</p>
            <p style={{ margin: 0, fontSize: 12, color: '#ccc3d8' }}>{roleLabel(role)}</p>
          </div>
          {user ? (
            <button type="button" onClick={logout} title="Log out" style={{ background: 'none', border: 0, color: '#ccc3d8', cursor: 'pointer', padding: 4 }}>
              <span className="material-symbols-outlined">logout</span>
            </button>
          ) : null}
        </div>
      </aside>

      <div className="stitch-main">
        <Outlet />
      </div>
    </div>
  );
}
