
import React from 'react';
import { BrowserRouter, Link, Route, Routes } from 'react-router-dom';

import LiveConsole from './pages/LiveConsole.jsx';
import Login from './pages/Login.jsx';
import Register from './pages/Register.jsx';
import TasksTemplates from './pages/TasksTemplates.jsx';
import Finance from './pages/Finance.jsx';

import HotelAdminDashboard from './HotelAdminDashboard.jsx';
import HotelManagement from './pages/HotelManagement.jsx';
import MenuManagement from './pages/MenuManagement.jsx';
import EventReport from './pages/EventReport.jsx';

function Home() {
  return (
    <main style={{ fontFamily: 'system-ui', padding: 32 }}>
      <h1>EventFlow EMS</h1>
      <p>Full-stack Event Management System — foundation running.</p>

      <p>
        <Link to="/login">Login</Link> ·{' '}
        <Link to="/register">Register</Link> ·{' '}
        <Link to="/console">Open Live Stage Console</Link> ·{' '}
        <Link to="/tasks">Tasks &amp; Templates</Link> ·{' '}
        <Link to="/finance">Finance</Link> ·{' '}
        <Link to="/hotel-admin">Hotel Admin Demo</Link> ·{' '}
        <Link to="/hotel-admin/menus">Menu Management</Link>
      </p>
    </main>
  );
}

export default function App() {
  return (
    <BrowserRouter>
      <Routes>
        <Route path="/" element={<Home />} />
        <Route path="/login" element={<Login />} />
        <Route path="/register" element={<Register />} />
        <Route path="/console" element={<LiveConsole />} />
        <Route path="/events/:eventId/console" element={<LiveConsole />} />
        <Route path="/tasks" element={<TasksTemplates />} />
        <Route path="/events/:eventId/tasks" element={<TasksTemplates />} />
        <Route path="/events/:eventId/report" element={<EventReport />} />

        <Route path="/finance" element={<Finance />} />

        <Route
          path="/hotel-admin/hotel"
          element={<HotelManagement />}
        />

        <Route
          path="/hotel-admin/menus"
          element={<MenuManagement />}
        />

        <Route
          path="/hotel-admin"
          element={<HotelAdminDashboard onLogout={() => {}} />}
        />
      </Routes>
    </BrowserRouter>
  );
}
