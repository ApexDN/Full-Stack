import React, { useState } from "react";
import { Link, useParams } from "react-router-dom";
import "./FloorPlanner.css";
import FloorPlanCanvas from "../components/FloorPlanCanvas.jsx";

const paletteItems = [
  {
    icon: "◉",
    name: "Round Table",
    type: "round-table",
    category: "table",
    width: 100,
    height: 100,
    color: "#7d39eb",
  },
  {
    icon: "▭",
    name: "Rectangular Table",
    type: "rectangular-table",
    category: "table",
    width: 140,
    height: 90,
    color: "#7d39eb",
  },
  {
    icon: "♙",
    name: "Banquet Chair",
    type: "banquet-chair",
    category: "seating",
    width: 40,
    height: 40,
    color: "#6540a5",
  },
  {
    icon: "▰",
    name: "Main Stage",
    type: "main-stage",
    category: "venue",
    width: 220,
    height: 90,
    color: "#5933a1",
  },
  {
    icon: "▦",
    name: "Sound Booth",
    type: "sound-booth",
    category: "venue",
    width: 110,
    height: 75,
    color: "#6540a5",
  },
  {
    icon: "▤",
    name: "Buffet Station",
    type: "buffet-station",
    category: "venue",
    width: 150,
    height: 65,
    color: "#6540a5",
  },
  {
    icon: "⇥",
    name: "Entry Gate",
    type: "entry-gate",
    category: "venue",
    width: 100,
    height: 55,
    color: "#6540a5",
  },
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

  const [objects, setObjects] = useState([]);
  const [selectedObjectId, setSelectedObjectId] = useState(null);
  const [placementItem, setPlacementItem] = useState(null);

  const selectedObject = objects.find(
    (object) => object.id === selectedObjectId,
  );

  function handleCanvasPlace(position) {
    if (!placementItem) return;

    const newObject = {
      id: crypto.randomUUID(),
      type: placementItem.type,
      name: placementItem.name,
      category: placementItem.category,
      x: Math.max(
        0,
        Math.min(
          1200 - placementItem.width,
          position.x - placementItem.width / 2,
        ),
      ),
      y: Math.max(
        0,
        Math.min(
          800 - placementItem.height,
          position.y - placementItem.height / 2,
        ),
      ),
      width: placementItem.width,
      height: placementItem.height,
      color: placementItem.color,
    };

    setObjects((previous) => [...previous, newObject]);
    setSelectedObjectId(newObject.id);
    setPlacementItem(null);
  }

  function handleObjectSelect(objectId) {
    setSelectedObjectId(objectId);
    setPlacementItem(null);
  }

  const handleObjectUpdate = (objectId, updates) => {
    setObjects((prevObjects) =>
      prevObjects.map((object) =>
        object.id === objectId ? { ...object, ...updates } : object,
      ),
    );
  };

  const handleDuplicateObject = () => {
    if (!selectedObject) return;

    const duplicatedObject = {
      ...selectedObject,
      id: crypto.randomUUID(),
      x: Math.min(selectedObject.x + 40, 1200 - selectedObject.width),
      y: Math.min(selectedObject.y + 40, 800 - selectedObject.height),
    };

    setObjects((prevObjects) => [...prevObjects, duplicatedObject]);
    setSelectedObjectId(duplicatedObject.id);
  };

  const handleDeleteObject = () => {
    if (!selectedObjectId) return;

    setObjects((prevObjects) =>
      prevObjects.filter((object) => object.id !== selectedObjectId),
    );

    setSelectedObjectId(null);
  };

  const tableCount = objects.filter(
    (object) => object.category === "table",
  ).length;

  const seatingCount = objects.filter(
    (object) => object.category === "seating",
  ).length;

  const otherCount = objects.filter(
    (object) => object.category === "venue",
  ).length;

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
                  <button
                    type="button"
                    className={`fp-palette-item ${
                      placementItem?.type === item.type ? "active" : ""
                    }`}
                    key={item.type}
                    onClick={() => {
                      setPlacementItem(item);
                      setSelectedObjectId(null);
                    }}
                    aria-pressed={placementItem?.type === item.type}
                  >
                    <span className="fp-palette-icon">{item.icon}</span>
                    <span>{item.name}</span>
                    <span className="fp-palette-add">+</span>
                  </button>
                ))}
              </div>

              <div className="fp-palette-tip">
                <strong>QUICK TIP</strong>
                <p>
                  Select an object from the library, then click an empty area of
                  the canvas to place it.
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

                <div className="fp-tool-group">
                  <button
                    type="button"
                    className="fp-tool"
                    onClick={handleDuplicateObject}
                    disabled={!selectedObject}
                  >
                    Duplicate
                  </button>
                  <button
                    type="button"
                    className="fp-tool fp-delete-tool"
                    onClick={handleDeleteObject}
                    disabled={!selectedObject}
                  >
                    Delete
                  </button>
                </div>
              </div>

              <FloorPlanCanvas
                objects={objects}
                selectedObjectId={selectedObjectId}
                placementItem={placementItem}
                onObjectSelect={handleObjectSelect}
                onCanvasPlace={handleCanvasPlace}
                onCanvasDeselect={() => setSelectedObjectId(null)}
                onObjectUpdate={handleObjectUpdate}
              />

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
                  <strong>{selectedObject?.name || "None"}</strong>
                </div>

                {selectedObject && (
                  <>
                    <div className="fp-detail-row">
                      <span>Category</span>
                      <strong>{selectedObject.category}</strong>
                    </div>

                    <div className="fp-detail-row">
                      <span>Position</span>
                      <strong>
                        {Math.round(selectedObject.x)},{" "}
                        {Math.round(selectedObject.y)}
                      </strong>
                    </div>

                    <div className="fp-detail-row">
                      <span>Dimensions</span>
                      <strong>
                        {selectedObject.width} × {selectedObject.height}
                      </strong>
                    </div>

                    <div className="fp-property-row">
                      <span>Rotation</span>
                      <strong>
                        {Math.round(selectedObject.rotation || 0)}°
                      </strong>
                    </div>
                  </>
                )}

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
                  <strong>{objects.length}</strong>
                </div>

                <div className="fp-detail-row">
                  <span>Tables</span>
                  <strong>{tableCount}</strong>
                </div>

                <div className="fp-detail-row">
                  <span>Seating</span>
                  <strong>{seatingCount}</strong>
                </div>

                <div className="fp-detail-row">
                  <span>Other Items</span>
                  <strong>{otherCount}</strong>
                </div>
              </section>

              <section className="fp-panel fp-details-panel">
                <div className="fp-panel-heading">
                  <h2>Workspace Status</h2>
                </div>

                <div className="fp-selected-object">
                  <span className="fp-selected-icon">
                    {selectedObject
                      ? paletteItems.find(
                          (item) => item.type === selectedObject.type,
                        )?.icon
                      : "◈"}
                  </span>

                  <div>
                    <strong>{selectedObject?.name || "New Layout"}</strong>
                    <span>
                      {selectedObject
                        ? "Object selected"
                        : objects.length > 0
                          ? `${objects.length} objects placed`
                          : "Waiting for design"}
                    </span>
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
