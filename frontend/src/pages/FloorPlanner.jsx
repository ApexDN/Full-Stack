import React, { useEffect, useMemo, useState } from "react";
import { Link, useParams } from "react-router-dom";
import "./FloorPlanner.css";
import FloorPlanCanvas from "../components/FloorPlanCanvas.jsx";
import { getUser } from "../auth.js";
import {
  createEventLayout,
  getCurrentEventLayout,
  getEvent,
  getHallLayout,
  saveHallLayout,
  updateEventLayout,
} from "../api/layoutApi.js";
import {
  CANVAS_HEIGHT,
  CANVAS_WIDTH,
  PALETTE_ITEMS,
  clampToCanvas,
  paletteMeta,
  toCanvasObject,
  toLayoutItem,
} from "../lib/floorPlan.js";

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
  const user = getUser();
  const isHotelMode = mode === "hotel";

  const [objects, setObjects] = useState([]);
  const [baseObjects, setBaseObjects] = useState([]);
  const [selectedObjectId, setSelectedObjectId] = useState(null);
  const [placementItem, setPlacementItem] = useState(null);
  const [canvasWidth, setCanvasWidth] = useState(CANVAS_WIDTH);
  const [canvasHeight, setCanvasHeight] = useState(CANVAS_HEIGHT);
  const [loading, setLoading] = useState(true);
  const [saving, setSaving] = useState(false);
  const [error, setError] = useState("");
  const [notice, setNotice] = useState("");
  const [dirty, setDirty] = useState(false);
  const [layoutId, setLayoutId] = useState(null);
  const [eventInfo, setEventInfo] = useState(null);
  const [hallInfo, setHallInfo] = useState(null);
  const [baseStatus, setBaseStatus] = useState("not-applicable");

  const selectedObject = objects.find((object) => object.id === selectedObjectId);
  const canEdit = isHotelMode
    ? user?.role === "hotel_admin"
    : user?.role === "organizer" || user?.role === "platform_admin";
  const readOnlyReason = !canEdit
    ? isHotelMode
      ? "Only the assigned hotel administrator can edit this hall layout."
      : "Only the event organizer or platform admin can edit this event layout."
    : "";

  useEffect(() => {
    let active = true;
    async function load() {
      setLoading(true);
      setError("");
      setNotice("");
      setDirty(false);
      setSelectedObjectId(null);
      setPlacementItem(null);
      setLayoutId(null);
      setObjects([]);
      setBaseObjects([]);
      setBaseStatus(isHotelMode ? "not-applicable" : "not-loaded");

      try {
        if (isHotelMode) {
          const res = await getHallLayout(hotelId, hallId);
          if (!active) return;
          const data = res.data || {};
          setHallInfo(data.hall || null);
          setCanvasWidth(Number(data.canvasWidth) || CANVAS_WIDTH);
          setCanvasHeight(Number(data.canvasHeight) || CANVAS_HEIGHT);
          setObjects((data.items || []).map(toCanvasObject));
          setNotice(data.exists ? "Hall layout loaded." : "No saved hall layout yet. Start drawing and save.");
          return;
        }

        const eventRes = await getEvent(eventId);
        if (!active) return;
        const event = eventRes.data;
        setEventInfo(event);

        const venueId = event?.venueId?._id || event?.venueId || null;
        const eventHallId = event?.hallId?._id || event?.hallId || null;
        let baseApplied = false;

        if (venueId && eventHallId) {
          try {
            const baseRes = await getHallLayout(venueId, eventHallId);
            if (!active) return;
            const base = baseRes.data || {};
            setHallInfo(base.hall || null);
            setCanvasWidth(Number(base.canvasWidth) || CANVAS_WIDTH);
            setCanvasHeight(Number(base.canvasHeight) || CANVAS_HEIGHT);
            setBaseObjects((base.items || []).map(toCanvasObject));
            setBaseStatus(base.exists && (base.items || []).length > 0 ? "loaded" : "empty");
            baseApplied = true;
          } catch (baseErr) {
            if (!active) return;
            setBaseStatus("unavailable");
            setNotice(baseErr.message || "Hotel base layout could not be loaded.");
          }
        } else {
          setBaseStatus("not-applicable");
        }

        const layoutRes = await getCurrentEventLayout(eventId);
        if (!active) return;
        const layout = layoutRes.data;
        if (layout) {
          setLayoutId(layout._id);
          setObjects((layout.items || []).map(toCanvasObject));
          if (!baseApplied) {
            if (layout.canvasWidth) setCanvasWidth(Number(layout.canvasWidth));
            if (layout.canvasHeight) setCanvasHeight(Number(layout.canvasHeight));
          }
          setNotice((prev) => prev || "Event layout loaded.");
        } else {
          setNotice((prev) => prev || (venueId && eventHallId ? "Hotel base loaded. Add event objects and save." : "Blank canvas ready. Add objects and save."));
        }
      } catch (err) {
        if (!active) return;
        setError(err.message || "Could not load layout.");
      } finally {
        if (active) setLoading(false);
      }
    }
    load();
    return () => {
      active = false;
    };
  }, [eventId, hallId, hotelId, isHotelMode]);

  function handleCanvasPlace(position) {
    if (!placementItem || !canEdit) return;
    const newObject = clampToCanvas({
      id: crypto.randomUUID(),
      type: placementItem.type,
      name: placementItem.name,
      category: placementItem.category,
      x: position.x - placementItem.width / 2,
      y: position.y - placementItem.height / 2,
      width: placementItem.width,
      height: placementItem.height,
      rotation: 0,
      color: placementItem.color,
    }, canvasWidth, canvasHeight);

    setObjects((previous) => [...previous, newObject]);
    setSelectedObjectId(newObject.id);
    setPlacementItem(null);
    setDirty(true);
    setError("");
  }

  function handleObjectSelect(objectId) {
    setSelectedObjectId(objectId);
    setPlacementItem(null);
  }

  function handleObjectUpdate(objectId, updates) {
    if (!canEdit) return;
    setObjects((prevObjects) =>
      prevObjects.map((object) =>
        object.id === objectId ? clampToCanvas({ ...object, ...updates }, canvasWidth, canvasHeight) : object,
      ),
    );
    setDirty(true);
  }

  function handleDuplicateObject() {
    if (!selectedObject || !canEdit) return;
    const duplicatedObject = clampToCanvas({
      ...selectedObject,
      id: crypto.randomUUID(),
      x: selectedObject.x + 40,
      y: selectedObject.y + 40,
    }, canvasWidth, canvasHeight);
    setObjects((prevObjects) => [...prevObjects, duplicatedObject]);
    setSelectedObjectId(duplicatedObject.id);
    setDirty(true);
  }

  function handleDeleteObject() {
    if (!selectedObjectId || !canEdit) return;
    setObjects((prevObjects) => prevObjects.filter((object) => object.id !== selectedObjectId));
    setSelectedObjectId(null);
    setDirty(true);
  }

  async function handleSave() {
    if (!canEdit || saving) return;
    setSaving(true);
    setError("");
    setNotice("");
    try {
      if (isHotelMode) {
        const res = await saveHallLayout(hotelId, hallId, {
          canvasWidth,
          canvasHeight,
          items: objects.map(toLayoutItem),
        });
        const data = res.data || {};
        setObjects((data.items || []).map(toCanvasObject));
        setDirty(false);
        setNotice("Hall layout saved.");
        return;
      }

      const venueId = eventInfo?.venueId?._id || eventInfo?.venueId || null;
      const eventHallId = eventInfo?.hallId?._id || eventInfo?.hallId || null;
      const payload = {
        venueId,
        hallId: eventHallId,
        canvasWidth,
        canvasHeight,
        items: objects.map(toLayoutItem),
      };

      const res = layoutId
        ? await updateEventLayout(eventId, layoutId, payload)
        : await createEventLayout(eventId, payload);
      const data = res.data || {};
      setLayoutId(data._id || layoutId);
      setObjects((data.items || []).map(toCanvasObject));
      setDirty(false);
      setNotice("Event layout saved.");
    } catch (err) {
      setError(err.message || "Could not save layout.");
    } finally {
      setSaving(false);
    }
  }

  const tableCount = objects.filter((object) => object.category === "table").length;
  const seatingCount = objects.filter((object) => object.category === "seating").length;
  const otherCount = objects.filter((object) => object.category === "venue").length;

  const pageTitle = isHotelMode ? "Hall Layout Designer" : "Event Floor Planner";
  const pageDescription = isHotelMode
    ? "Create and manage the permanent layout of your hotel hall."
    : "Arrange your event space and prepare the final floor plan.";
  const workspaceTitle = isHotelMode ? "Hotel Hall Base Map" : "Event Layout";
  const contextId = isHotelMode
    ? `Hall ID: ${hallId || "Not selected"}`
    : `Event ID: ${eventId || "Not selected"}`;

  const baseStatusLabel = useMemo(() => {
    if (isHotelMode) return "Not applicable";
    if (baseStatus === "loaded") return "Loaded (locked)";
    if (baseStatus === "empty") return "No base items";
    if (baseStatus === "unavailable") return "Unavailable";
    return "Not loaded";
  }, [baseStatus, isHotelMode]);

  const saveLabel = saving
    ? "Saving..."
    : isHotelMode
      ? "Save Hall Layout"
      : "Save Event Layout";

  return (
    <div className="fp-app">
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
            <Link to="/" className="fp-nav-item"><span>⌂</span>Dashboard</Link>
            <a href="#planner" className="fp-nav-item active"><span>▦</span>Floor Planner</a>
            <a href="#layout" className="fp-nav-item"><span>▤</span>Layout Details</a>
          </nav>

          <p className="fp-workspace-label">TOOLS</p>
          <nav className="fp-nav">
            <a href="#objects" className="fp-nav-item"><span>◇</span>Objects Library</a>
            <a href="#settings" className="fp-nav-item"><span>⚙</span>Settings</a>
          </nav>
        </div>

        <div className="fp-profile">
          <div className="fp-avatar">U</div>
          <div>
            <strong>{user?.name || "Current User"}</strong>
            <span>{isHotelMode ? "Hotel Admin" : "Event Organizer"}</span>
          </div>
        </div>
      </aside>

      <main className="fp-main">
        <header className="fp-header">
          <div className="fp-breadcrumb">
            <Link to="/">EventFlow</Link>
            <span>/</span>
            <span>{pageTitle}</span>
          </div>

          <div className="fp-header-actions">
            <button
              className="fp-btn fp-btn-secondary"
              onClick={handleSave}
              disabled={!canEdit || saving || loading}
              title={!canEdit ? readOnlyReason : "Save current layout"}
            >
              {saving ? "Saving..." : !canEdit ? "Read only" : dirty ? "Save Draft" : "Saved"}
            </button>
            <button
              className="fp-btn fp-btn-primary"
              onClick={handleSave}
              disabled={!canEdit || saving || loading}
              title={!canEdit ? readOnlyReason : undefined}
            >
              {saveLabel}
            </button>
          </div>
        </header>

        <div className="fp-content">
          <section className="fp-page-heading">
            <div>
              <h1>{pageTitle}</h1>
              <p>{pageDescription}</p>
            </div>
            <span className="fp-draft-badge">● {loading ? "Loading" : dirty ? "Unsaved" : "Saved"}</span>
          </section>

          <section className="fp-event-summary">
            <SummaryItem
              label={isHotelMode ? "WORKSPACE TYPE" : "EVENT"}
              value={isHotelMode ? "Hotel Hall Layout" : eventInfo?.title || "Current Event"}
            />
            <SummaryItem
              label={isHotelMode ? "HOTEL ID" : "VENUE"}
              value={isHotelMode ? hotelId || "Not selected" : eventInfo?.venueId?.name || (eventInfo?.venueId ? "Hotel venue" : "Home / Outdoor")}
            />
            <SummaryItem
              label={isHotelMode ? "HALL" : "HALL / SPACE"}
              value={isHotelMode ? hallInfo?.name || hallId || "Not selected" : hallInfo?.name || (eventInfo?.hallId ? "Selected hall" : "No hall")}
            />
            <SummaryItem label="MODE" value={isHotelMode ? "Base Hall Map" : "Event Layout"} />
          </section>

          <section className={`fp-mode-notice ${isHotelMode ? "hotel-notice" : "event-notice"}`}>
            <span className="fp-notice-icon">{isHotelMode ? "◆" : "◇"}</span>
            <div>
              <strong>{isHotelMode ? "Hotel-owned base layout" : "Organizer-owned event layout"}</strong>
              <p>
                {isHotelMode
                  ? "This is the permanent hall configuration. Only the assigned hotel administrator can save changes to this layout."
                  : "Event-specific objects are saved separately. If a hotel hall base exists, it is shown as a locked background and is never saved into the event layout."}
              </p>
            </div>
          </section>

          {(error || notice) && (
            <section className="fp-mode-notice" style={{ marginBottom: 16, borderColor: error ? '#f87171' : '#6ee7b7' }}>
              <span className="fp-notice-icon">{error ? "!" : "i"}</span>
              <div>
                <strong>{error ? "Layout message" : "Status"}</strong>
                <p>{error || notice}</p>
              </div>
            </section>
          )}

          <section className="fp-workspace" id="planner">
            <aside className="fp-panel fp-palette" id="objects">
              <div className="fp-panel-heading">
                <h2>Objects Library</h2>
                <p>Available layout elements</p>
              </div>

              <div className="fp-palette-list">
                {PALETTE_ITEMS.map((item) => (
                  <button
                    type="button"
                    className={`fp-palette-item ${placementItem?.type === item.type ? "active" : ""}`}
                    key={item.type}
                    onClick={() => {
                      if (!canEdit) return;
                      setPlacementItem(item);
                      setSelectedObjectId(null);
                    }}
                    aria-pressed={placementItem?.type === item.type}
                    disabled={!canEdit}
                  >
                    <span className="fp-palette-icon">{item.icon}</span>
                    <span>{item.name}</span>
                    <span className="fp-palette-add">+</span>
                  </button>
                ))}
              </div>

              <div className="fp-palette-tip">
                <strong>{canEdit ? "QUICK TIP" : "READ ONLY"}</strong>
                <p>{canEdit ? "Select an object from the library, then click an empty area of the canvas to place it." : readOnlyReason}</p>
              </div>
            </aside>

            <section className="fp-panel fp-canvas-panel">
              <div className="fp-canvas-toolbar">
                <div className="fp-tool-group">
                  <button className="fp-tool active" disabled>↖ Select</button>
                  <button className="fp-tool" disabled>✥ Move</button>
                  <button className="fp-tool" disabled>⊞ Grid</button>
                </div>
                <div className="fp-tool-group">
                  <button className="fp-tool" disabled>−</button>
                  <button className="fp-tool" disabled>100%</button>
                  <button className="fp-tool" disabled>+</button>
                </div>
                <div className="fp-tool-group">
                  <button type="button" className="fp-tool" onClick={handleDuplicateObject} disabled={!selectedObject || !canEdit}>Duplicate</button>
                  <button type="button" className="fp-tool fp-delete-tool" onClick={handleDeleteObject} disabled={!selectedObject || !canEdit}>Delete</button>
                </div>
              </div>

              <FloorPlanCanvas
                objects={objects}
                baseObjects={baseObjects}
                selectedObjectId={selectedObjectId}
                placementItem={placementItem}
                onObjectSelect={handleObjectSelect}
                onCanvasPlace={handleCanvasPlace}
                onCanvasDeselect={() => setSelectedObjectId(null)}
                onObjectUpdate={handleObjectUpdate}
                canvasWidth={canvasWidth}
                canvasHeight={canvasHeight}
              />

              <div className="fp-canvas-footer">
                <div className="fp-legend">
                  <span><i className="legend-purple" /> Layout objects</span>
                  <span><i className="legend-lime" /> Selected object</span>
                  {!isHotelMode && <span><i className="legend-grey" /> Locked hotel base</span>}
                </div>
                <span>{loading ? "Loading layout..." : contextId}</span>
              </div>
            </section>

            <aside className="fp-right-column">
              <section className="fp-panel fp-details-panel">
                <div className="fp-panel-heading">
                  <h2>Properties</h2>
                  <p>Layout information</p>
                </div>
                <div className="fp-detail-row"><span>Layout Type</span><strong>{isHotelMode ? "Hall Base Map" : "Event Layout"}</strong></div>
                <div className="fp-detail-row"><span>Editing Mode</span><strong>{canEdit ? "Editable" : "Read only"}</strong></div>
                <div className="fp-detail-row"><span>Selected Object</span><strong>{selectedObject?.name || "None"}</strong></div>
                {selectedObject && (
                  <>
                    <div className="fp-detail-row"><span>Category</span><strong>{selectedObject.category}</strong></div>
                    <div className="fp-detail-row"><span>Position</span><strong>{Math.round(selectedObject.x)}, {Math.round(selectedObject.y)}</strong></div>
                    <div className="fp-detail-row"><span>Dimensions</span><strong>{selectedObject.width} × {selectedObject.height}</strong></div>
                    <div className="fp-property-row"><span>Rotation</span><strong>{Math.round(selectedObject.rotation || 0)}°</strong></div>
                  </>
                )}
                {!isHotelMode && (
                  <div className="fp-detail-row"><span>Hotel Base</span><strong className="fp-status-locked">{baseStatusLabel}</strong></div>
                )}
              </section>

              <section className="fp-panel fp-details-panel" id="layout">
                <div className="fp-panel-heading">
                  <h2>Layout Summary</h2>
                  <p>Current workspace overview</p>
                </div>
                <div className="fp-detail-row"><span>Total Objects</span><strong>{objects.length}</strong></div>
                <div className="fp-detail-row"><span>Tables</span><strong>{tableCount}</strong></div>
                <div className="fp-detail-row"><span>Seating</span><strong>{seatingCount}</strong></div>
                <div className="fp-detail-row"><span>Other Items</span><strong>{otherCount}</strong></div>
              </section>

              <section className="fp-panel fp-details-panel">
                <div className="fp-panel-heading"><h2>Workspace Status</h2></div>
                <div className="fp-selected-object">
                  <span className="fp-selected-icon">
                    {selectedObject ? paletteMeta(selectedObject.type).icon : "◈"}
                  </span>
                  <div>
                    <strong>{selectedObject?.name || workspaceTitle}</strong>
                    <span>
                      {loading ? "Loading..." : error ? "Action required" : selectedObject ? "Object selected" : objects.length > 0 ? `${objects.length} objects placed` : "Waiting for design"}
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
