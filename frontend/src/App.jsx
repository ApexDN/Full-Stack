import React from 'react';
import { BrowserRouter, Link, Route, Routes } from 'react-router-dom';
import Navbar from './components/Navbar.jsx';
import LiveConsole from './pages/LiveConsole.jsx';
import Login from './pages/Login.jsx';
import Register from './pages/Register.jsx';
import TasksTemplates from './pages/TasksTemplates.jsx';
import Finance from './pages/Finance.jsx';
import Notifications from './pages/Notifications.jsx';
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
        <Route path="/console" element={<LiveConsole />} />
        <Route path="/events/:eventId/console" element={<LiveConsole />} />
        <Route path="/tasks" element={<TasksTemplates />} />
        <Route path="/events/:eventId/tasks" element={<TasksTemplates />} />
        <Route path="/finance" element={<Finance />} />
        <Route path="/notifications" element={<Notifications />} />
      </Routes>
    </BrowserRouter>
  );
}
