import React, { useEffect, useMemo, useRef, useState } from "react";
import { Link, useParams } from "react-router-dom";
import { io } from "socket.io-client";
import "./FloorPlanner.css";
import FloorPlanCanvas from "../components/FloorPlanCanvas.jsx";
import { API_URL, getToken, getUser } from "../auth.js";
import {
  createEventLayout,
  createHandoffRequest,
  getCurrentEventLayout,
  getEvent,
  getEventHandoffRequests,
  getHallLayout,
  getHotelHandoffRequests,
  respondToHotelHandoffRequest,
  saveHallLayout,
  sendEventLayout,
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

function useCountUpOnLoad(target, loading, duration = 900) {
  const [value, setValue] = useState(0);
  const startedRef = useRef(false);
  const rafRef = useRef(0);

  useEffect(() => {
    if (loading) {
      startedRef.current = false;
      setValue(0);
      return undefined;
    }
    if (startedRef.current) {
      setValue(target);
      return undefined;
    }
    startedRef.current = true;
    if (!target || window.matchMedia?.("(prefers-reduced-motion: reduce)").matches) {
      setValue(target || 0);
      return undefined;
    }
    const t0 = performance.now();
    const tick = (t) => {
      const p = Math.min(1, (t - t0) / duration);
      const eased = 1 - Math.pow(1 - p, 3);
      setValue(Math.round(target * eased));
      if (p < 1) rafRef.current = requestAnimationFrame(tick);
    };
    rafRef.current = requestAnimationFrame(tick);
    return () => cancelAnimationFrame(rafRef.current);
  }, [target, loading, duration]);

  return value;
}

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
  const [sending, setSending] = useState(false);
  const [requestingHandoff, setRequestingHandoff] = useState(false);
  const [error, setError] = useState("");
  const [notice, setNotice] = useState("");
  const [dirty, setDirty] = useState(false);
  const [layoutId, setLayoutId] = useState(null);
  const [layoutStatus, setLayoutStatus] = useState("draft");
  const [eventInfo, setEventInfo] = useState(null);
  const [hallInfo, setHallInfo] = useState(null);
  const [baseStatus, setBaseStatus] = useState("not-applicable");
  const [handoffRequests, setHandoffRequests] = useState([]);
  const [hotelHandoffs, setHotelHandoffs] = useState([]);
  const [respondingHandoffId, setRespondingHandoffId] = useState(null);
  const [handoffNote, setHandoffNote] = useState("");
  const [refreshingHandoff, setRefreshingHandoff] = useState(false);
  const [zoom, setZoom] = useState(1);
  const [showGrid, setShowGrid] = useState(true);
  const [toolMode, setToolMode] = useState("select"); // select | move

  const selectedObject = objects.find((object) => object.id === selectedObjectId);
  const isAssignedHotelAdmin =
    user?.role === "hotel_admin" &&
    Boolean(hotelId) &&
    String(user?.hotelId) === String(hotelId);
  const canEdit = isHotelMode
    ? isAssignedHotelAdmin
    : user?.role === "organizer" || user?.role === "platform_admin";
  const readOnlyReason = !canEdit
    ? isHotelMode
      ? "Only the assigned hotel administrator can edit this hall layout."
      : "Only the event organizer or platform admin can edit this event layout."
    : "";

  const eventVenueId = eventInfo?.venueId?._id || eventInfo?.venueId || null;
  const eventHallId = eventInfo?.hallId?._id || eventInfo?.hallId || null;
  const isHotelEvent = !isHotelMode && Boolean(eventVenueId);
  const latestHandoff = handoffRequests[0] || null;
  const canRequestHandoff = isHotelEvent && user?.role === "organizer";
  const handoffReason = !canRequestHandoff
    ? "Only the event organizer can request a hotel handoff review."
    : latestHandoff?.status === "pending"
      ? "A handoff request is already pending."
      : "Save and request hotel handoff review";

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
      setLayoutStatus("draft");
      setObjects([]);
      setBaseObjects([]);
      setBaseStatus(isHotelMode ? "not-applicable" : "not-loaded");
      setHandoffRequests([]);
      setHotelHandoffs([]);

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
          if (isAssignedHotelAdmin) {
            try {
              const handoffRes = await getHotelHandoffRequests("pending");
              if (active) setHotelHandoffs(Array.isArray(handoffRes.data) ? handoffRes.data : []);
            } catch {
              // non-blocking; pending handoff list is supplemental
            }
          }
          return;
        }

        const eventRes = await getEvent(eventId);
        if (!active) return;
        const event = eventRes.data;
        setEventInfo(event);

        const venueId = event?.venueId?._id || event?.venueId || null;
        const eventHall = event?.hallId?._id || event?.hallId || null;
        let baseApplied = false;

        if (venueId && eventHall) {
          try {
            const baseRes = await getHallLayout(venueId, eventHall);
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
          setLayoutStatus(layout.status || "draft");
          setObjects((layout.items || []).map(toCanvasObject));
          if (!baseApplied) {
            if (layout.canvasWidth) setCanvasWidth(Number(layout.canvasWidth));
            if (layout.canvasHeight) setCanvasHeight(Number(layout.canvasHeight));
          }
          setNotice((prev) => prev || (layout.status === "sent" ? "Latest layout was sent to hotel. Save a new revision to edit." : "Event layout loaded."));
        } else {
          setNotice((prev) => prev || (venueId && eventHall ? "Hotel base loaded. Add event objects and save." : "Blank canvas ready. Add objects and save."));
        }

        if (venueId) {
          try {
            const handoffRes = await getEventHandoffRequests(eventId);
            if (active) setHandoffRequests(Array.isArray(handoffRes.data) ? handoffRes.data : []);
          } catch {
            // non-blocking; handoff list is supplemental
          }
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
  }, [eventId, hallId, hotelId, isAssignedHotelAdmin, isHotelMode]);

  useEffect(() => {
    if (!getToken() || (isHotelMode ? !isAssignedHotelAdmin : !eventId)) return undefined;

    const socket = io(API_URL.replace(/\/api$/, ""), {
      auth: { token: getToken() },
    });

    const onResponded = (payload) => {
      if (isHotelMode || String(payload?.eventId) !== String(eventId) || !payload?.data) return;
      const updated = payload.data;
      setHandoffRequests((prev) => [
        updated,
        ...prev.filter((item) => String(item._id) !== String(updated._id)),
      ]);
      setNotice(
        updated.status === "accepted"
          ? "The hotel admin accepted your handoff request."
          : "The hotel admin rejected your handoff request.",
      );
    };

    const onRequested = (payload) => {
      if (isHotelMode) {
        if (String(payload?.hotelId) !== String(hotelId)) return;
        getHotelHandoffRequests("pending")
          .then((res) => setHotelHandoffs(Array.isArray(res.data) ? res.data : []))
          .catch(() => {});
        return;
      }
      if (String(payload?.eventId) !== String(eventId)) return;
      getEventHandoffRequests(eventId)
        .then((res) => setHandoffRequests(Array.isArray(res.data) ? res.data : []))
        .catch(() => {});
    };

    socket.on("layout.handoff.responded", onResponded);
    socket.on("layout.handoff.requested", onRequested);
    return () => socket.disconnect();
  }, [eventId, hotelId, isAssignedHotelAdmin, isHotelMode]);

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
    if (layoutStatus === "sent") setLayoutStatus("draft");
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
    if (layoutStatus === "sent") setLayoutStatus("draft");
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
    if (layoutStatus === "sent") setLayoutStatus("draft");
    setDirty(true);
  }

  function handleDeleteObject() {
    if (!selectedObjectId || !canEdit) return;
    setObjects((prevObjects) => prevObjects.filter((object) => object.id !== selectedObjectId));
    setSelectedObjectId(null);
    if (layoutStatus === "sent") setLayoutStatus("draft");
    setDirty(true);
  }

  async function persistLayout() {
    if (isHotelMode) {
      const res = await saveHallLayout(hotelId, hallId, {
        canvasWidth,
        canvasHeight,
        items: objects.map(toLayoutItem),
      });
      const data = res.data || {};
      setObjects((data.items || []).map(toCanvasObject));
      setDirty(false);
      return data;
    }

    const payload = {
      venueId: eventVenueId,
      hallId: eventHallId,
      canvasWidth,
      canvasHeight,
      items: objects.map(toLayoutItem),
    };

    // Sent layouts are immutable on the backend; create a new revision.
    const res = layoutId && layoutStatus !== "sent"
      ? await updateEventLayout(eventId, layoutId, payload)
      : await createEventLayout(eventId, payload);
    const data = res.data || {};
    setLayoutId(data._id || layoutId);
    setLayoutStatus(data.status || "draft");
    setObjects((data.items || []).map(toCanvasObject));
    setDirty(false);
    return data;
  }

  async function handleSave() {
    if (!canEdit || saving || sending || requestingHandoff) return;
    setSaving(true);
    setError("");
    setNotice("");
    try {
      await persistLayout();
      setNotice(isHotelMode ? "Hall layout saved." : "Event layout saved.");
    } catch (err) {
      setError(err.message || "Could not save layout.");
    } finally {
      setSaving(false);
    }
  }

  async function handleSendToHotel() {
    if (!isHotelEvent || !canEdit || saving || sending || requestingHandoff) return;
    setSending(true);
    setError("");
    setNotice("");
    try {
      const saved = dirty || !layoutId ? await persistLayout() : { _id: layoutId };
      const id = saved?._id || layoutId;
      const res = await sendEventLayout(eventId, id);
      const data = res.data || {};
      setLayoutId(data._id || id);
      setLayoutStatus(data.status || "sent");
      setNotice(dirty ? "Layout saved and sent to the hotel." : "Layout sent to the hotel.");
    } catch (err) {
      setError(err.message || "Could not send layout to hotel.");
    } finally {
      setSending(false);
    }
  }

  async function handleHandoffRequest() {
    if (!canRequestHandoff || busy || loading || latestHandoff?.status === "pending") return;
    setRequestingHandoff(true);
    setError("");
    setNotice("");
    try {
      if (dirty || !layoutId) await persistLayout();
      const res = await createHandoffRequest(eventId, handoffNote.trim());
      const created = res.data;
      if (created) setHandoffRequests((prev) => [created, ...prev.filter((r) => r._id !== created._id)]);
      setHandoffNote("");
      setNotice("Handoff request sent to the hotel admin.");
    } catch (err) {
      setError(err.message || "Could not send handoff request.");
      await handleRefreshHandoff();
    } finally {
      setRequestingHandoff(false);
    }
  }

  async function handleRefreshHandoff() {
    if (!isHotelEvent || refreshingHandoff) return;
    setRefreshingHandoff(true);
    try {
      const res = await getEventHandoffRequests(eventId);
      setHandoffRequests(Array.isArray(res.data) ? res.data : []);
    } catch (err) {
      setError(err.message || "Could not refresh handoff requests.");
    } finally {
      setRefreshingHandoff(false);
    }
  }

  async function handleHotelHandoffResponse(requestId, decision) {
    if (!isAssignedHotelAdmin || respondingHandoffId || busy) return;
    setRespondingHandoffId(requestId);
    setError("");
    setNotice("");
    try {
      const res = await respondToHotelHandoffRequest(requestId, decision);
      if (res.data) {
        setHotelHandoffs((prev) => prev.filter((item) => String(item._id) !== String(res.data._id)));
      } else {
        setHotelHandoffs((prev) => prev.filter((item) => String(item._id) !== String(requestId)));
      }
      setNotice(`Handoff request ${decision === "accept" ? "accepted" : "rejected"}.`);
    } catch (err) {
      setError(err.message || `Could not ${decision} handoff request.`);
    } finally {
      setRespondingHandoffId(null);
    }
  }

  const tableCountTarget = objects.filter((object) => object.category === "table").length;
  const seatingCountTarget = objects.filter((object) => object.category === "seating").length;
  const otherCountTarget = objects.filter((object) => object.category === "venue").length;
  const tableCount = useCountUpOnLoad(tableCountTarget, loading);
  const seatingCount = useCountUpOnLoad(seatingCountTarget, loading);
  const otherCount = useCountUpOnLoad(otherCountTarget, loading);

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

  const saveLabel = saving ? "Saving..." : isHotelMode ? "Save Hall Layout" : "Save Event Layout";
  const busy = saving || sending || requestingHandoff;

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
              disabled={!canEdit || busy || loading}
              title={!canEdit ? readOnlyReason : "Save current layout"}
            >
              {saving ? "Saving..." : !canEdit ? "Read only" : dirty ? "Save Draft" : "Saved"}
            </button>
            {isHotelEvent && (
              <>
                <button
                  className="fp-btn fp-btn-secondary"
                  onClick={handleSendToHotel}
                  disabled={!canEdit || busy || loading || objects.length === 0}
                  title={!canEdit ? readOnlyReason : "Save and send this layout to the hotel"}
                >
                  {sending ? "Sending..." : "Send to Hotel"}
                </button>
                <button
                  className="fp-btn fp-btn-secondary"
                  onClick={handleHandoffRequest}
                  disabled={!canRequestHandoff || busy || loading || objects.length === 0 || latestHandoff?.status === "pending"}
                  title={handoffReason}
                >
                  {requestingHandoff ? "Requesting..." : "Request Handoff"}
                </button>
              </>
            )}
            <button
              className="fp-btn fp-btn-primary"
              onClick={handleSave}
              disabled={!canEdit || busy || loading}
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

              <div className="fp-palette-list fp-panel-stagger">
                {PALETTE_ITEMS.map((item) => (
                  <button
                    type="button"
                    className={`fp-palette-item ${placementItem?.type === item.type ? "active" : ""}`}
                    key={item.type}
                    onClick={() => {
                      if (!canEdit) return;
                      setPlacementItem(item);
                      setSelectedObjectId(null);
                      setToolMode("select");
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
                  <button
                    type="button"
                    className={`fp-tool ${toolMode === "select" ? "active" : ""}`}
                    onClick={() => { setToolMode("select"); setPlacementItem(null); }}
                    title="Select and move objects"
                    aria-pressed={toolMode === "select"}
                  >
                    ↖ Select
                  </button>
                  <button
                    type="button"
                    className={`fp-tool ${toolMode === "move" ? "active" : ""}`}
                    onClick={() => { setToolMode("move"); setPlacementItem(null); setSelectedObjectId(null); }}
                    title="Pan the canvas by dragging"
                    aria-pressed={toolMode === "move"}
                  >
                    ✥ Move
                  </button>
                  <button
                    type="button"
                    className={`fp-tool ${showGrid ? "active" : ""}`}
                    onClick={() => setShowGrid((v) => !v)}
                    title={showGrid ? "Hide grid" : "Show grid"}
                    aria-pressed={showGrid}
                  >
                    ⊞ Grid
                  </button>
                </div>

                <div className="fp-tool-group">
                  <button type="button" className="fp-tool" onClick={() => setZoom((z) => Math.max(0.5, Number((z - 0.1).toFixed(2))))} title="Zoom out">−</button>
                  <button type="button" className="fp-tool" onClick={() => setZoom(1)} title="Reset zoom">{Math.round(zoom * 100)}%</button>
                  <button type="button" className="fp-tool" onClick={() => setZoom((z) => Math.min(2, Number((z + 0.1).toFixed(2))))} title="Zoom in">+</button>
                </div>

                <div className="fp-tool-group">
                  <button type="button" className="fp-tool" onClick={handleDuplicateObject} disabled={!selectedObject || !canEdit}>Duplicate</button>
                  <button type="button" className="fp-tool fp-delete-tool" onClick={handleDeleteObject} disabled={!selectedObject || !canEdit}>Delete</button>
                </div>
              </div>

              {loading ? (
                <div className="fp-canvas-loading" role="status" aria-live="polite">
                  <div className="fp-shimmer fp-shimmer-line" />
                  <div className="fp-shimmer fp-shimmer-canvas" />
                  <p>Loading layout...</p>
                </div>
              ) : (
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
                  zoom={zoom}
                  showGrid={showGrid}
                  panMode={toolMode === "move"}
                />
              )}

              <div className="fp-canvas-footer">
                <div className="fp-legend">
                  <span><i className="legend-purple" /> Layout objects</span>
                  <span><i className="legend-lime" /> Selected object</span>
                  {!isHotelMode && <span><i className="legend-grey" /> Locked hotel base</span>}
                </div>
                <span>{loading ? "Loading layout..." : contextId}</span>
              </div>
            </section>

            <aside className="fp-right-column fp-panel-stagger">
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
                {!isHotelMode && <div className="fp-detail-row"><span>Layout Status</span><strong>{layoutStatus === "sent" ? "Sent" : "Draft"}</strong></div>}
              </section>

              {isHotelEvent && (
                <section className="fp-panel fp-details-panel">
                  <div className="fp-panel-heading">
                    <h2>Hotel Handoff</h2>
                    <p>Send layout and request review</p>
                  </div>
                  <div className="fp-detail-row"><span>Latest Request</span><strong>{latestHandoff ? latestHandoff.status : "None"}</strong></div>
                  {canRequestHandoff && (
                    <>
                      <textarea
                        className="fp-handoff-note"
                        placeholder="Optional note for the hotel admin"
                        value={handoffNote}
                        onChange={(event) => setHandoffNote(event.target.value)}
                        disabled={busy || loading || latestHandoff?.status === "pending"}
                        maxLength={500}
                        aria-label="Handoff note for hotel admin"
                      />
                      <p style={{ fontSize: 11, color: "#8f8a96", marginTop: 8 }}>
                        &quot;Send to Hotel&quot; saves and marks the layout as sent. &quot;Request Handoff&quot; asks the assigned hotel admin to review it.
                      </p>
                    </>
                  )}

                  {handoffRequests.length > 0 && (
                    <div className="fp-handoff-list">
                      {handoffRequests.slice(0, 5).map((request) => (
                        <div className="fp-handoff-item" key={request._id}>
                          <div className="fp-handoff-item-head">
                            <span className="fp-handoff-date">
                              {request.requestedAt ? new Date(request.requestedAt).toLocaleString() : "Requested"}
                            </span>
                            <span className={`fp-handoff-status ${request.status}`}>{request.status}</span>
                          </div>
                          {request.note && <p className="fp-handoff-text">{request.note}</p>}
                          {request.respondedAt && (
                            <p className="fp-handoff-text">
                              Responded {new Date(request.respondedAt).toLocaleString()}
                            </p>
                          )}
                        </div>
                      ))}
                    </div>
                  )}

                  <button
                    type="button"
                    className="fp-handoff-refresh"
                    onClick={handleRefreshHandoff}
                    disabled={refreshingHandoff || loading}
                  >
                    {refreshingHandoff ? "Refreshing..." : "Refresh Handoff Status"}
                  </button>
                </section>
              )}

              {isHotelMode && isAssignedHotelAdmin && (
                <section className="fp-panel fp-details-panel">
                  <div className="fp-panel-heading">
                    <h2>Pending Handoffs</h2>
                    <p>Organizer layout review requests</p>
                  </div>
                  {hotelHandoffs.length === 0 ? (
                    <p className="fp-handoff-text">No pending handoff requests.</p>
                  ) : (
                    <div className="fp-handoff-list">
                      {hotelHandoffs.map((request) => (
                        <div className="fp-handoff-item" key={request._id}>
                          <div className="fp-handoff-item-head">
                            <strong style={{ fontSize: 11 }}>{request.eventTitle || "Event layout"}</strong>
                            <span className="fp-handoff-date">
                              {request.requestedAt ? new Date(request.requestedAt).toLocaleDateString() : ""}
                            </span>
                          </div>
                          <p className="fp-handoff-text">
                            {request.organizerName || "Organizer"}
                            {request.guestCount ? ` · ${request.guestCount} guests` : ""}
                          </p>
                          {request.note && <p className="fp-handoff-text">{request.note}</p>}
                          <div className="fp-handoff-actions">
                            <button
                              type="button"
                              className="fp-handoff-action accept"
                              onClick={() => handleHotelHandoffResponse(request._id, "accept")}
                              disabled={busy || respondingHandoffId === request._id}
                            >
                              {respondingHandoffId === request._id ? "Saving..." : "Accept"}
                            </button>
                            <button
                              type="button"
                              className="fp-handoff-action reject"
                              onClick={() => handleHotelHandoffResponse(request._id, "reject")}
                              disabled={busy || respondingHandoffId === request._id}
                            >
                              Reject
                            </button>
                          </div>
                        </div>
                      ))}
                    </div>
                  )}
                </section>
              )}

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
