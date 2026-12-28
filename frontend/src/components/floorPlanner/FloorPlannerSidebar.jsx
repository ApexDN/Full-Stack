import React, { useState } from "react";
import { Link } from "react-router-dom";

const WORKSPACE_NAV = [
  ["planner", "▦", "Floor Planner"],
  ["layout", "▤", "Layout Details"],
];

const TOOLS_NAV = [
  ["objects", "◇", "Objects Library"],
  ["settings", "⚙", "Settings"],
];

export default function FloorPlannerSidebar({ user, isHotelMode }) {
  const [activeNav, setActiveNav] = useState("planner");

  function handleNavClick(section) {
    setActiveNav(section);
    const target = document.getElementById(section);
    if (!target) return;
    const reduced = window.matchMedia?.("(prefers-reduced-motion: reduce)").matches;
    target.scrollIntoView({ behavior: reduced ? "auto" : "smooth", block: "start" });
  }

  function renderItem([section, icon, label]) {
    const active = activeNav === section;
    return (
      <button
        key={section}
        type="button"
        className={`fp-nav-item${active ? " active" : ""}`}
        aria-current={active ? "page" : undefined}
        onClick={() => handleNavClick(section)}
      >
        <span aria-hidden="true">{icon}</span>
        {label}
      </button>
    );
  }

  const initial = (user?.name || "U").trim().charAt(0).toUpperCase() || "U";

  return (
    <aside className="fp-sidebar">
      <div>
        <Link to="/" className="fp-brand">
          <div className="fp-brand-icon">E</div>
          <div>
            <strong>EventFlow</strong>
            <span>EVENT MANAGEMENT</span>
          </div>
        </Link>

        <p className="fp-workspace-label">WORKSPACE</p>
        <nav className="fp-nav" aria-label="Workspace navigation">
          <Link to="/" className="fp-nav-item"><span>⌂</span>Dashboard</Link>
          {WORKSPACE_NAV.map(renderItem)}
        </nav>

        <p className="fp-workspace-label">TOOLS</p>
        <nav className="fp-nav" aria-label="Tools navigation">
          {TOOLS_NAV.map(renderItem)}
        </nav>
      </div>

      <div className="fp-profile">
        <div className="fp-avatar">{initial}</div>
        <div>
          <strong>{user?.name || "Current User"}</strong>
          <span>{isHotelMode ? "Hotel Admin" : "Event Organizer"}</span>
        </div>
      </div>
    </aside>
  );
}
