import React from 'react';
import { BrowserRouter, Link, Route, Routes } from 'react-router-dom';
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
import HotelAdminDashboard from './HotelAdminDashboard.jsx';
import HotelManagement from './pages/HotelManagement.jsx';
import MenuManagement from './pages/MenuManagement.jsx';
import EventReport from './pages/EventReport.jsx';
import { getUser } from './auth.js';

function Home() {
  const user = getUser();
  return (
    <main className="page">
      <section className="hero">
        <h1>EventFlow EMS</h1>
        <p>Plan events, run the show live, and track every deliverable in one place.</p>
        <p style={{ marginTop: 16 }}>
          {user ? (
            <Link className="btn" to="/console">Open Live Stage Console</Link>
          ) : (
            <>
              <Link className="btn" to="/login">Login</Link>{' '}
              <Link className="btn btn-secondary" to="/register">Create account</Link>
            </>
          )}
        </p>
      </section>

      <section className="quick-links">
        <Link className="quick-link" to="/console">
          <strong>Live Stage Console</strong>
          <span>Event-day run sheet with live cue countdowns and 30/10-minute performer reminders.</span>
        </Link>
        <Link className="quick-link" to="/tasks">
          <strong>Tasks &amp; Templates</strong>
          <span>Track deliverables, requirements, reusable templates, and internal notes per event.</span>
        </Link>
        <Link className="quick-link" to="/performers">
          <strong>Performers</strong>
          <span>Browse the performer catalogue, set availability, and get smart suggestions for your event.</span>
        </Link>
      </section>
    </main>
  );
}

export default function App() {
  return (
    <BrowserRouter>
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
        <Route
          path="/hotels/:hotelId/halls/:hallId/layout"
          element={<FloorPlanner mode="hotel" />}
        />
        <Route
          path="/events/:eventId/floor-plan"
          element={<FloorPlanner mode="event" />}
        />
        <Route path="/events/:eventId/report" element={<EventReport />} />
        <Route path="/hotel-admin/hotel" element={<HotelManagement />} />
        <Route path="/hotel-admin/menus" element={<MenuManagement />} />
        <Route path="/hotel-admin" element={<HotelAdminDashboard onLogout={() => {}} />} />
      </Routes>
    </BrowserRouter>
  );
}