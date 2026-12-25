import React from "react";
import { Link, useParams } from "react-router-dom";
import "./FloorPlanner.css";

const paletteItems = [
  { icon: "◉", name: "Round Table", category: "table" },
  { icon: "▭", name: "Rectangular Table", category: "table" },
  { icon: "♙", name: "Banquet Chair", category: "seating" },
  { icon: "▰", name: "Main Stage", category: "venue" },
  { icon: "▦", name: "Sound Booth", category: "venue" },
  { icon: "▤", name: "Buffet Station", category: "venue" },
  { icon: "⇥", name: "Entry Gate", category: "venue" },
];

function SummaryItem({ label, value }) {
  return (
    <div className="fp-summary-item">
      <span>{label}</span>
      <strong>{value}</strong>
    </div>
  );
}

function FloorPlanner({ mode }) {
  const { hotelId, hallId, eventId } = useParams();

  const isHotelMode = mode === "hotel";

  const pageTitle = isHotelMode
    ? "Hall Layout Designer"
    : "Event Floor Planner";

  const pageDescription = isHotelMode
    ? "Create and manage the permanent layout of your hotel hall."
    : "Arrange your event space and prepare the final floor plan.";

  const workspaceTitle = isHotelMode ? "Hotel Hall Base Map" : "Event Layout";

  const contextId = isHotelMode
    ? `Hall ID: ${hallId || "Not selected"}`
    : `Event ID: ${eventId || "Not selected"}`;

  return (
    <div className="fp-app">
      {/* Sidebar */}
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

          <nav className="fp-nav">
            <Link to="/" className="fp-nav-item">
              <span>⌂</span>
              Dashboard
            </Link>

            <a href="#planner" className="fp-nav-item active">
              <span>▦</span>
              Floor Planner
            </a>

            <a href="#layout" className="fp-nav-item">
              <span>▤</span>
              Layout Details
            </a>
          </nav>

          <p className="fp-workspace-label">TOOLS</p>

          <nav className="fp-nav">
            <a href="#objects" className="fp-nav-item">
              <span>◇</span>
              Objects Library
            </a>

            <a href="#settings" className="fp-nav-item">
              <span>⚙</span>
              Settings
            </a>
          </nav>
        </div>

        <div className="fp-profile">
          <div className="fp-avatar">U</div>
          <div>
            <strong>Current User</strong>
            <span>{isHotelMode ? "Hotel Admin" : "Event Organizer"}</span>
          </div>
        </div>
      </aside>

      {/* Main workspace */}
      <main className="fp-main">
        <header className="fp-header">
          <div className="fp-breadcrumb">
            <Link to="/">EventFlow</Link>
            <span>/</span>
            <span>{pageTitle}</span>
          </div>

          <div className="fp-header-actions">
            <button className="fp-btn fp-btn-secondary" disabled>
              Save Draft
            </button>
            <button className="fp-btn fp-btn-primary" disabled>
              {isHotelMode ? "Save Hall Layout" : "Save Event Layout"}
            </button>
          </div>
        </header>

        <div className="fp-content">
          {/* Page heading */}
          <section className="fp-page-heading">
            <div>
              <h1>{pageTitle}</h1>
              <p>{pageDescription}</p>
            </div>

            <span className="fp-draft-badge">● Draft</span>
          </section>

          {/* Context information */}
          <section className="fp-event-summary">
            <SummaryItem
              label={isHotelMode ? "WORKSPACE TYPE" : "EVENT"}
              value={isHotelMode ? "Hotel Hall Layout" : "Current Event"}
            />

            <SummaryItem
              label={isHotelMode ? "HOTEL ID" : "VENUE"}
              value={isHotelMode ? hotelId || "Not selected" : "Not selected"}
            />

            <SummaryItem
              label={isHotelMode ? "HALL ID" : "EVENT ID"}
              value={
                isHotelMode
                  ? hallId || "Not selected"
                  : eventId || "Not selected"
              }
            />

            <SummaryItem
              label="MODE"
              value={isHotelMode ? "Base Hall Map" : "Event Layout"}
            />
          </section>

          {/* Hotel / event mode information */}
          <section
            className={`fp-mode-notice ${isHotelMode ? "hotel-notice" : "event-notice"}`}
          >
            <span className="fp-notice-icon">{isHotelMode ? "◆" : "◇"}</span>

            <div>
              <strong>
                {isHotelMode
                  ? "Hotel-owned base layout"
                  : "Organizer-owned event layout"}
              </strong>

              <p>
                {isHotelMode
                  ? "This is the permanent hall configuration. Only the hotel administrator should modify this layout."
                  : "Event-specific arrangements will be added here. If a hotel hall is selected, its base map will be loaded as a locked layer."}
              </p>
            </div>
          </section>

          {/* Main workspace */}
          <section className="fp-workspace" id="planner">
            {/* Left palette */}
            <aside className="fp-panel fp-palette" id="objects">
              <div className="fp-panel-heading">
                <h2>Objects Library</h2>
                <p>Available layout elements</p>
              </div>

              <div className="fp-palette-list">
                {paletteItems.map((item) => (
                  <div className="fp-palette-item" key={item.name}>
                    <span className="fp-palette-icon">{item.icon}</span>
                    <span>{item.name}</span>
                    <span className="fp-palette-add">+</span>
                  </div>
                ))}
              </div>

              <div className="fp-palette-tip">
                <strong>QUICK TIP</strong>
                <p>
                  Select an object from the library to add it to your floor
                  plan. Object placement will be available in the next stage.
                </p>
              </div>
            </aside>

            {/* Canvas area */}
            <section className="fp-panel fp-canvas-panel">
              <div className="fp-canvas-toolbar">
                <div className="fp-tool-group">
                  <button className="fp-tool active" disabled>
                    ↖ Select
                  </button>
                  <button className="fp-tool" disabled>
                    ✥ Move
                  </button>
                  <button className="fp-tool" disabled>
                    ⊞ Grid
                  </button>
                </div>

                <div className="fp-tool-group">
                  <button className="fp-tool" disabled>
                    −
                  </button>
                  <button className="fp-tool" disabled>
                    100%
                  </button>
                  <button className="fp-tool" disabled>
                    +
                  </button>
                </div>
              </div>

              <div className="fp-canvas-placeholder">
                <div className="fp-placeholder-content">
                  <div className="fp-placeholder-icon">▦</div>
                  <h2>{workspaceTitle}</h2>

                  <p>
                    {isHotelMode
                      ? "Your permanent hall layout will be designed here."
                      : "Your event floor plan will be designed here."}
                  </p>

                  <span>2D CANVAS WORKSPACE</span>
                  <small>
                    Interactive canvas and grid will be implemented in Part 2.
                  </small>
                </div>
              </div>

              <div className="fp-canvas-footer">
                <div className="fp-legend">
                  <span>
                    <i className="legend-purple" /> Layout objects
                  </span>
                  <span>
                    <i className="legend-lime" /> Selected object
                  </span>
                  {!isHotelMode && (
                    <span>
                      <i className="legend-grey" /> Locked hotel base
                    </span>
                  )}
                </div>

                <span>{contextId}</span>
              </div>
            </section>

            {/* Right properties panel */}
            <aside className="fp-right-column">
              <section className="fp-panel fp-details-panel">
                <div className="fp-panel-heading">
                  <h2>Properties</h2>
                  <p>Layout information</p>
                </div>

                <div className="fp-detail-row">
                  <span>Layout Type</span>
                  <strong>
                    {isHotelMode ? "Hall Base Map" : "Event Layout"}
                  </strong>
                </div>

                <div className="fp-detail-row">
                  <span>Editing Mode</span>
                  <strong>{isHotelMode ? "Editable" : "Editable"}</strong>
                </div>

                <div className="fp-detail-row">
                  <span>Selected Object</span>
                  <strong>None</strong>
                </div>

                {!isHotelMode && (
                  <div className="fp-detail-row">
                    <span>Hotel Base</span>
                    <strong className="fp-status-locked">Not loaded</strong>
                  </div>
                )}
              </section>

              <section className="fp-panel fp-details-panel" id="layout">
                <div className="fp-panel-heading">
                  <h2>Layout Summary</h2>
                  <p>Current workspace overview</p>
                </div>

                <div className="fp-detail-row">
                  <span>Total Objects</span>
                  <strong>0</strong>
                </div>

                <div className="fp-detail-row">
                  <span>Tables</span>
                  <strong>0</strong>
                </div>

                <div className="fp-detail-row">
                  <span>Seating</span>
                  <strong>0</strong>
                </div>

                <div className="fp-detail-row">
                  <span>Other Items</span>
                  <strong>0</strong>
                </div>
              </section>

              <section className="fp-panel fp-details-panel">
                <div className="fp-panel-heading">
                  <h2>Workspace Status</h2>
                </div>

                <div className="fp-selected-object">
                  <span className="fp-selected-icon">◈</span>
                  <div>
                    <strong>New Layout</strong>
                    <span>Waiting for design</span>
                  </div>
                </div>
              </section>
            </aside>
          </section>
        </div>
      </main>
    </div>
  );
}

export default FloorPlanner;
