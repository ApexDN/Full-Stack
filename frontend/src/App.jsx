import React, { useEffect } from 'react';
import { BrowserRouter, Route, Routes, useLocation } from 'react-router-dom';
import Navbar from './components/Navbar.jsx';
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

function Home() {
  return <HomeDashboard />;
}

// Smooth scroll-to-top on navigation/reload — only for Dulan's screens
// (home/auth/console/tasks); other screens keep their own scroll behaviour.
const MY_ROUTE = /^\/($|login|register|forgot-password|reset-password|console|tasks(\/|$)|events\/[^/]+\/(console|tasks)(\/|$))/;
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

export default function App() {
  return (
    <BrowserRouter>
      <ScrollTopOnNav />
      <Navbar />
      <Routes>
        <Route path="/" element={<Home />} />
        <Route path="/login" element={<Login />} />
        <Route path="/register" element={<Register />} />
        <Route path="/forgot-password" element={<ForgotPassword />} />
        <Route path="/reset-password" element={<ResetPassword />} />
        <Route path="/console" element={<LiveConsole />} />
        <Route path="/events/:eventId/console" element={<LiveConsole />} />
        <Route path="/tasks" element={<TasksTemplates />} />
        <Route path="/events/:eventId/tasks" element={<TasksTemplates />} />
        <Route path="/performers" element={<PerformerCatalogue />} />
        <Route path="/performers/suggestions" element={<PerformerSuggestions />} />
        <Route path="/performers/:id/availability" element={<PerformerAvailability />} />
        <Route path="/events/:eventId/performer-suggestions" element={<PerformerSuggestions />} />
        <Route path="/bookings" element={<PerformerBookings />} />
        <Route path="/events/:eventId/bookings" element={<PerformerBookings />} />
        <Route path="/finance" element={<Finance />} />
        <Route path="/notifications" element={<Notifications />} />
        <Route path="/my-tickets" element={<MyTickets />} />
        <Route path="/tickets" element={<BuyTickets />} />
        <Route path="/tickets/:eventId" element={<BuyTickets />} />
        <Route path="/checkin" element={<GateCheckin />} />
        <Route
          path="/hotels/:hotelId/halls/:hallId/layout"
          element={<FloorPlanner mode="hotel" />}
        />
        <Route
          path="/events/:eventId/floor-plan"
          element={<FloorPlanner mode="event" />}
        />
      </Routes>
    </BrowserRouter>
  );
}