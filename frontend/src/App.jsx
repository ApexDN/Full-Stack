import React, { useEffect } from 'react';
import { BrowserRouter, Navigate, Route, Routes, useLocation } from 'react-router-dom';
import LiveConsole from './pages/LiveConsole.jsx';
import Login from './pages/Login.jsx';
import Register from './pages/Register.jsx';
import ForgotPassword from './pages/ForgotPassword.jsx';
import ResetPassword from './pages/ResetPassword.jsx';
import TasksTemplates from './pages/TasksTemplates.jsx';
import PerformerCatalogue from './pages/performers/PerformerCatalogue.jsx';
import PerformerAvailability from './pages/performers/PerformerAvailability.jsx';
import PerformerSuggestions from './pages/performers/PerformerSuggestions.jsx';
import PerformerBookings from './pages/performers/PerformerBookings.jsx';
import Finance from './pages/Finance.jsx';
import Notifications from './pages/Notifications.jsx';
import FloorPlanner from './pages/FloorPlanner.jsx';
import MyTickets from './pages/MyTickets.jsx';
import BuyTickets from './pages/BuyTickets.jsx';
import GateCheckin from './pages/GateCheckin.jsx';
import HomeDashboard from './pages/HomeDashboard.jsx';
import HotelAdminDashboard from './HotelAdminDashboard.jsx';
import HotelManagement from './pages/HotelManagement.jsx';
import MenuManagement from './pages/MenuManagement.jsx';
import EventReport from './pages/EventReport.jsx';
import CreateEvent from './pages/CreateEvent.jsx';
import CalendarPage from './pages/CalendarPage.jsx';
import ArtistRequests from './pages/ArtistRequests.jsx';
import Profile from './pages/Profile.jsx';
import GlobalShell from './components/GlobalShell.jsx';
import { getUser } from './auth.js';

function RoleGuard({ allow, children }) {
  const user = getUser();
  if (!user) return <Navigate to="/login" replace />;
  if (allow && !allow.includes(user.role)) {
    const to = user.role === 'hotel_admin' ? '/hotel-admin' : user.role === 'artist' ? '/artist/requests' : '/';
    return <Navigate to={to} replace />;
  }
  return children;
}

const hotelUi = (page) => <div className="hotel-ui">{page}</div>;

function Home() {
  return <HomeDashboard />;
}

// Smooth scroll-to-top on navigation/reload.
const MY_ROUTE = /^\/($|login|register|forgot-password|reset-password|console|tasks(\/|$)|finance|notifications|events\/[^/]+\/(console|tasks)(\/|$))/;
function ScrollTopOnNav() {
  const { pathname } = useLocation();
  useEffect(() => {
    if (!MY_ROUTE.test(pathname)) return;
    const scroller = document.querySelector('.stitch-main, .home-main-scroll, .stitch-root');
    if (scroller) scroller.scrollTo({ top: 0, behavior: 'smooth' });
    window.scrollTo({ top: 0, behavior: 'smooth' });
  }, [pathname]);
  return null;
}

function TopPullLoader() {
  const { pathname } = useLocation();
  const pillRef = React.useRef(null);
  const [visible, setVisible] = React.useState(false);
  const [refreshing, setRefreshing] = React.useState(false);
  const firstNavRef = React.useRef(true);

  const mine = MY_ROUTE.test(pathname);

  React.useEffect(() => {
    if (!mine) return undefined;
    if (firstNavRef.current) { firstNavRef.current = false; return undefined; }
    setRefreshing(true);
    const t = setTimeout(() => setRefreshing(false), 550);
    return () => clearTimeout(t);
  }, [pathname, mine]);

  React.useEffect(() => {
    if (!mine) return undefined;
    const getScroller = () => document.querySelector('.stitch-main, .home-main-scroll, .stitch-root');
    let startY = null;
    let pull = 0;
    let wheelTimer = null;

    const render = () => {
      const el = pillRef.current;
      if (!el) return;
      const capped = Math.min(pull, 140);
      el.style.transform = `translate(-50%, ${-84 + capped}px)`;
    };
    const triggerReload = () => {
      setRefreshing(true);
      setVisible(true);
      setTimeout(() => window.location.reload(), 450);
    };
    const onTouchStart = (e) => {
      const sc = getScroller();
      if (sc && sc.scrollTop <= 0) startY = e.touches[0].clientY;
    };
    const onTouchMove = (e) => {
      const sc = getScroller();
      if (startY == null || !sc || sc.scrollTop > 0) return;
      const dy = e.touches[0].clientY - startY;
      if (dy > 0) {
        e.preventDefault();
        pull = dy * 0.6;
        setVisible(true);
        render();
      }
    };
    const onTouchEnd = () => {
      if (pull > 140) { triggerReload(); return; }
      pull = 0; startY = null; setVisible(false);
      if (pillRef.current) pillRef.current.style.transform = 'translate(-50%, -84px)';
    };
    const onWheel = (e) => {
      const sc = getScroller();
      if (!sc || sc.scrollTop > 0 || e.deltaY >= 0) return;
      pull = Math.min(pull + (-e.deltaY) * 0.12, 160);
      setVisible(true);
      render();
      clearTimeout(wheelTimer);
      wheelTimer = setTimeout(() => {
        if (pull > 150) triggerReload();
        else { pull = 0; setVisible(false); if (pillRef.current) pillRef.current.style.transform = 'translate(-50%, -84px)'; }
      }, 260);
    };

    document.addEventListener('touchstart', onTouchStart, { passive: true });
    document.addEventListener('touchmove', onTouchMove, { passive: false });
    document.addEventListener('touchend', onTouchEnd, { passive: true });
    document.addEventListener('wheel', onWheel, { passive: true });
    return () => {
      document.removeEventListener('touchstart', onTouchStart);
      document.removeEventListener('touchmove', onTouchMove);
      document.removeEventListener('touchend', onTouchEnd);
      document.removeEventListener('wheel', onWheel);
      clearTimeout(wheelTimer);
    };
  }, [mine]);

  React.useEffect(() => { render2(); }, [visible, refreshing]);
  function render2() {
    const el = pillRef.current;
    if (!el) return;
    if (refreshing) el.style.transform = 'translate(-50%, 0px)';
    else if (!visible) el.style.transform = 'translate(-50%, -84px)';
  }

  if (!mine) return null;
  const show = visible || refreshing;
  return (
    <div ref={pillRef} className={`stitch-pull-loader${show ? ' visible' : ''}${refreshing ? ' refreshing' : ''}`} aria-hidden="true">
      <img src="/stitch/login/logo.png" alt="" />
      <span className="pull-ring"></span>
      <span className="pull-text">{refreshing ? 'Refreshing…' : 'Pull to refresh'}</span>
    </div>
  );
}

function ProCursor() {
  const cursorRef = React.useRef(null);
  React.useEffect(() => {
    const el = cursorRef.current;
    if (!el) return undefined;
    const onMove = (e) => {
      el.style.transform = `translate(${e.clientX}px, ${e.clientY}px)`;
      if (el.style.opacity !== '1') el.style.opacity = '1';
    };
    const onOver = (e) => {
      const t = e.target;
      const interactive = t.closest && t.closest('a, button, input, select, textarea, [role="button"], label, .stitch-kpi, .stitch-approach-card, .stitch-template-card, .amasha-card, tr');
      el.classList.toggle('hover', Boolean(interactive));
    };
    const onDown = (e) => {
      el.classList.add('down');
      const r = document.createElement('span');
      r.className = 'stitch-click-ripple';
      r.style.left = e.clientX + 'px';
      r.style.top = e.clientY + 'px';
      document.body.appendChild(r);
      setTimeout(() => r.remove(), 600);
    };
    const onUp = () => { el.classList.remove('down'); };
    const onLeave = () => { el.style.opacity = '0'; };
    const onEnter = () => { el.style.opacity = '1'; };
    window.addEventListener('mousemove', onMove);
    window.addEventListener('mouseover', onOver);
    window.addEventListener('mousedown', onDown);
    window.addEventListener('mouseup', onUp);
    document.addEventListener('mouseleave', onLeave);
    document.addEventListener('mouseenter', onEnter);
    return () => {
      window.removeEventListener('mousemove', onMove);
      window.removeEventListener('mouseover', onOver);
      window.removeEventListener('mousedown', onDown);
      window.removeEventListener('mouseup', onUp);
      document.removeEventListener('mouseleave', onLeave);
      document.removeEventListener('mouseenter', onEnter);
    };
  }, []);
  return (
    <div ref={cursorRef} className="stitch-cursor-arrow" aria-hidden="true">
      <svg viewBox="0 0 24 32" xmlns="http://www.w3.org/2000/svg">
        <path className="cursor-outline" d="M1 1 L1 27 L8.2 19.6 L13.4 30.5 L17.8 28.4 L12.4 17.8 L22 17.8 Z" />
        <path className="cursor-fill" d="M3.2 5.2 L3.2 22.2 L8.1 17.1 L13.7 28.2 L15.6 27.3 L9.9 16.1 L17.8 16.1 Z" />
      </svg>
    </div>
  );
}

export default function App() {
  return (
    <BrowserRouter>
      <ScrollTopOnNav />
      <TopPullLoader />
      <ProCursor />
      <Routes>
        {/* Auth pages (no global nav) */}
        <Route path="/login" element={<Login />} />
        <Route path="/register" element={<Register />} />
        <Route path="/forgot-password" element={<ForgotPassword />} />
        <Route path="/reset-password" element={<ResetPassword />} />

        {/* App pages (shared global nav) */}
        <Route element={<GlobalShell />}>
          <Route path="/" element={<RoleGuard allow={['member','platform_admin','artist','hotel_admin']}><Home /></RoleGuard>} />
          <Route path="/events/new" element={<RoleGuard allow={['member','platform_admin']}><CreateEvent /></RoleGuard>} />
          <Route path="/calendar" element={<RoleGuard allow={['member','platform_admin']}><CalendarPage /></RoleGuard>} />
          <Route path="/console" element={<RoleGuard allow={['member','platform_admin']}><LiveConsole /></RoleGuard>} />
          <Route path="/events/:eventId/console" element={<RoleGuard allow={['member','platform_admin']}><LiveConsole /></RoleGuard>} />
          <Route path="/tasks" element={<RoleGuard allow={['member','platform_admin']}><TasksTemplates /></RoleGuard>} />
          <Route path="/events/:eventId/tasks" element={<RoleGuard allow={['member','platform_admin']}><TasksTemplates /></RoleGuard>} />
          <Route path="/artist/requests" element={<RoleGuard allow={['artist','platform_admin']}><ArtistRequests /></RoleGuard>} />
          <Route path="/profile" element={<RoleGuard allow={['member','artist','hotel_admin','platform_admin']}><Profile /></RoleGuard>} />
          <Route path="/performers" element={<PerformerCatalogue />} />
          <Route path="/performers/suggestions" element={<PerformerSuggestions />} />
          <Route path="/performers/:id/availability" element={<PerformerAvailability />} />
          <Route path="/events/:eventId/performer-suggestions" element={<PerformerSuggestions />} />
          <Route path="/bookings" element={<PerformerBookings />} />
          <Route path="/events/:eventId/bookings" element={<PerformerBookings />} />
          <Route path="/finance" element={<RoleGuard allow={['member','platform_admin']}><Finance /></RoleGuard>} />
          <Route path="/notifications" element={<Notifications />} />
          <Route path="/my-tickets" element={<MyTickets />} />
          <Route path="/tickets" element={<BuyTickets />} />
          <Route path="/tickets/:eventId" element={<BuyTickets />} />
          <Route path="/checkin" element={<GateCheckin />} />
          <Route path="/hotels/:hotelId/halls/:hallId/layout" element={<FloorPlanner mode="hotel" />} />
          <Route path="/events/:eventId/floor-plan" element={<FloorPlanner mode="event" />} />
          <Route path="/events/:eventId/report" element={hotelUi(<EventReport />)} />
          <Route path="/hotel-admin" element={<RoleGuard allow={['hotel_admin','platform_admin']}>{hotelUi(<HotelAdminDashboard />)}</RoleGuard>} />
          <Route path="/hotel-admin/hotel" element={<RoleGuard allow={['hotel_admin','platform_admin']}>{hotelUi(<HotelManagement />)}</RoleGuard>} />
          <Route path="/hotel-admin/menus" element={<RoleGuard allow={['hotel_admin','platform_admin']}>{hotelUi(<MenuManagement />)}</RoleGuard>} />
        </Route>
      </Routes>
    </BrowserRouter>
  );
}
