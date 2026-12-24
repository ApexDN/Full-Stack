import React from "react";
import { BrowserRouter, Link, Route, Routes } from "react-router-dom";
import LiveConsole from "./pages/LiveConsole.jsx";
import Login from "./pages/Login.jsx";
import Register from "./pages/Register.jsx";
import TasksTemplates from "./pages/TasksTemplates.jsx";
import Finance from "./pages/Finance.jsx";
import FloorPlanner from "./pages/FloorPlanner.jsx";

function Home() {
  return (
    <main style={{ fontFamily: "system-ui", padding: 32 }}>
      <h1>EventFlow EMS</h1>
      <p>Full-stack Event Management System — foundation running.</p>
      <p>
        <Link to="/login">Login</Link> · <Link to="/register">Register</Link> ·{" "}
        <Link to="/console">Open Live Stage Console</Link> ·{" "}
        <Link to="/tasks">Tasks &amp; Templates</Link>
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
        <Route path="/finance" element={<Finance />} />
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
