import React, { useEffect, useMemo, useState } from "react";
import { Link, useParams } from "react-router-dom";
import { io } from "socket.io-client";
import { API_URL, getToken, getUser } from "../auth.js";
import FloorPlanCanvas from "../components/FloorPlanCanvas.jsx";
import {
  createEventLayout,
  createHandoffRequest,
  emailEventLayout,
  getCurrentEventLayout,
  getEvent,
  getEventHandoffRequests,
  getHallLayout,
  getHotelHallAvailability,
  getHotelHandoffRequests,
  respondToHotelHandoffRequest,
  saveHallLayout,
  sendEventLayout,
  setEventHall,
  updateEventLayout,
} from "../api/layoutApi.js";
import {
  PALETTE_ITEMS,
  PIXELS_PER_METER,
  clampToCanvas,
  toCanvasObject,
  toCanvasWall,
  toLayoutItem,
  toLayoutWall,
  wallLengthMeters,
} from "../lib/floorPlan.js";
import "./FloorPlanner.css";

const validMeters = (value) => {
  const parsed = Number(value);
  return Number.isFinite(parsed) && parsed >= 1 && parsed <= 500 ? parsed : null;
};

const positiveText = (value) =>
  Number.isFinite(Number(value)) && Number(value) > 0 ? String(value) : "";

function FloorPlanner({ mode }) {
  const { eventId, hotelId, hallId } = useParams();
  const user = getUser();
  const isHotelMode = mode === "hotel";
  const isAssignedHotelAdmin = isHotelMode &&
    user?.role === "hotel_admin" &&
    String(user?.hotelId) === String(hotelId);
  const canEdit = isHotelMode
    ? isAssignedHotelAdmin
    : user?.role === "member" || user?.role === "platform_admin";

  const [eventInfo, setEventInfo] = useState(null);
  const [hallInfo, setHallInfo] = useState(null);
  const [availableHalls, setAvailableHalls] = useState([]);
  const [selectedHallId, setSelectedHallId] = useState("");
  const [savedHallId, setSavedHallId] = useState("");
  const [baseWalls, setBaseWalls] = useState([]);
  const [savedBaseWalls, setSavedBaseWalls] = useState([]);
  const [savedHallInfo, setSavedHallInfo] = useState(null);
  const [walls, setWalls] = useState([]);
  const [savedWalls, setSavedWalls] = useState([]);
  const [objects, setObjects] = useState([]);
  const [savedObjects, setSavedObjects] = useState([]);
  const [widthMeters, setWidthMeters] = useState("");
  const [heightMeters, setHeightMeters] = useState("");
  const [savedDimensions, setSavedDimensions] = useState({ width: "", height: "" });
  const [layoutId, setLayoutId] = useState(null);
  const [savedLayoutId, setSavedLayoutId] = useState(null);
  const [layoutStatus, setLayoutStatus] = useState("draft");
  const [savedLayoutStatus, setSavedLayoutStatus] = useState("draft");
  const [selectedObjectId, setSelectedObjectId] = useState(null);
  const [selectedWallId, setSelectedWallId] = useState(null);
  const [wallLengthInput, setWallLengthInput] = useState("");
  const [placementItem, setPlacementItem] = useState(null);
  const [wallMode, setWallMode] = useState(false);
  const [showGrid, setShowGrid] = useState(true);
  const [zoom, setZoom] = useState(1);
  const [loading, setLoading] = useState(true);
  const [loadingHall, setLoadingHall] = useState(false);
  const [saving, setSaving] = useState(false);
  const [sending, setSending] = useState(false);
  const [emailing, setEmailing] = useState(false);
  const [requestingHandoff, setRequestingHandoff] = useState(false);
  const [error, setError] = useState("");
  const [notice, setNotice] = useState("");
  const [dirty, setDirty] = useState(false);
  const [emailRecipient, setEmailRecipient] = useState("");
  const [handoffNote, setHandoffNote] = useState("");
  const [handoffRequests, setHandoffRequests] = useState([]);
  const [hotelHandoffs, setHotelHandoffs] = useState([]);
  const [respondingHandoffId, setRespondingHandoffId] = useState(null);

  const isHotelEvent = !isHotelMode && Boolean(eventInfo?.venueId);
  const isOwnEvent = !isHotelMode && !eventInfo?.venueId;
  const currentWalls = isHotelMode ? walls : isHotelEvent ? baseWalls : walls;
  const selectedWall = (isHotelMode || isOwnEvent)
    ? walls.find((wall) => wall.id === selectedWallId)
    : null;
  const selectedObject = objects.find((object) => object.id === selectedObjectId);
  const latestHandoff = handoffRequests[0] || null;
  const canRequestHandoff = isHotelEvent && user?.role === "member";
  const eventHallId = eventInfo?.hallId?._id || eventInfo?.hallId || "";
  const hotelMapReady = baseWalls.length >= 3;
  const selectedHallAvailable = availableHalls.some((hall) =>
    String(hall._id) === String(selectedHallId) && hall.available,
  );
  const eventLayoutEditable = canEdit &&
    (!isHotelEvent || (selectedHallAvailable && hotelMapReady));
  const wallEditingAllowed = canEdit && (isHotelMode || isOwnEvent);
  const canvasWidth = (validMeters(widthMeters) || 0) * PIXELS_PER_METER;
  const canvasHeight = (validMeters(heightMeters) || 0) * PIXELS_PER_METER;
  const canvasReady = canvasWidth > 0 && canvasHeight > 0;
  const busy = saving || sending || emailing || requestingHandoff;
  const layoutCanSave = canEdit &&
    canvasReady &&
    (!isHotelMode || walls.length >= 3) &&
    (!isHotelEvent || (selectedHallId && selectedHallAvailable && hotelMapReady));

  useEffect(() => {
    setWallLengthInput(selectedWall ? wallLengthMeters(selectedWall).toFixed(2) : "");
  }, [selectedWallId, selectedWall?.x1, selectedWall?.y1, selectedWall?.x2, selectedWall?.y2]);

  useEffect(() => {
    let active = true;
    async function load() {
      setLoading(true);
      setError("");
      setNotice("");
      setDirty(false);
      setLayoutId(null);
      setSavedLayoutId(null);
      setLayoutStatus("draft");
      setSavedLayoutStatus("draft");
      setEventInfo(null);
      setBaseWalls([]);
      setSavedBaseWalls([]);
      setAvailableHalls([]);
      setWalls([]);
      setSavedWalls([]);
      setObjects([]);
      setSavedObjects([]);
      setWidthMeters("");
      setHeightMeters("");
      setSavedDimensions({ width: "", height: "" });
      setSelectedHallId("");
      setSavedHallId("");
      setHallInfo(null);
      setSavedHallInfo(null);
      setHandoffRequests([]);
      setHotelHandoffs([]);

      try {
        if (isHotelMode) {
          const response = await getHallLayout(hotelId, hallId);
          if (!active) return;
          const data = response.data || {};
          const width = positiveText(data.widthMeters ?? data.hall?.width);
          const height = positiveText(data.heightMeters ?? data.hall?.height);
          const loadedWalls = (data.walls || []).map(toCanvasWall);
          setHallInfo(data.hall || null);
          setWidthMeters(width);
          setHeightMeters(height);
          setSavedDimensions({ width, height });
          setWalls(loadedWalls);
          setSavedWalls(loadedWalls);
          setNotice(data.exists ? "Hall wall plan loaded." : "Draw and save the hall outline.");
          if (isAssignedHotelAdmin) {
            const requests = await getHotelHandoffRequests("pending");
            if (active) setHotelHandoffs(Array.isArray(requests.data) ? requests.data : []);
          }
          return;
        }

        const [eventResponse, layoutResponse] = await Promise.all([
          getEvent(eventId),
          getCurrentEventLayout(eventId),
        ]);
        if (!active) return;
        const event = eventResponse.data;
        const layout = layoutResponse.data;
        setEventInfo(event);
        setLayoutId(layout?._id || null);
        setSavedLayoutId(layout?._id || null);
        setLayoutStatus(layout?.status || "draft");
        setSavedLayoutStatus(layout?.status || "draft");
        const loadedObjects = (layout?.items || []).map(toCanvasObject);
        setObjects(loadedObjects);
        setSavedObjects(loadedObjects);

        if (event?.venueId) {
          const venueId = event.venueId?._id || event.venueId;
          const [availabilityResponse, requestsResponse] = await Promise.all([
            getHotelHallAvailability(venueId, eventId),
            getEventHandoffRequests(eventId),
          ]);
          if (!active) return;
          const halls = availabilityResponse.data?.halls || [];
          setAvailableHalls(halls);
          setHandoffRequests(Array.isArray(requestsResponse.data) ? requestsResponse.data : []);
          const chosenHall = layout?.hallId || event.hallId || "";
          setSelectedHallId(String(chosenHall));
          setSavedHallId(String(chosenHall));

          if (chosenHall) {
            const baseResponse = await getHallLayout(venueId, chosenHall, eventId);
            if (!active) return;
            const base = baseResponse.data || {};
            const width = positiveText(base.widthMeters ?? base.hall?.width);
            const height = positiveText(base.heightMeters ?? base.hall?.height);
            const selectedHall = base.hall || halls.find((hall) => String(hall._id) === String(chosenHall)) || null;
            const loadedBaseWalls = (base.walls || []).map(toCanvasWall);
            setHallInfo(selectedHall);
            setSavedHallInfo(selectedHall);
            setWidthMeters(width);
            setHeightMeters(height);
            setSavedDimensions({ width, height });
            setBaseWalls(loadedBaseWalls);
            setSavedBaseWalls(loadedBaseWalls);
            setNotice(base.exists ? "Hotel hall walls loaded. Add your event furniture." : "This hall has no saved wall plan yet.");
          } else {
            setSavedBaseWalls([]);
            setNotice("Select an available hotel hall to load its wall plan.");
          }
        } else {
          const width = positiveText(layout?.widthMeters ?? (layout?.canvasWidth ? layout.canvasWidth / PIXELS_PER_METER : ""));
          const height = positiveText(layout?.heightMeters ?? (layout?.canvasHeight ? layout.canvasHeight / PIXELS_PER_METER : ""));
          const ownWalls = (layout?.walls || []).map(toCanvasWall);
          setWidthMeters(width);
          setHeightMeters(height);
          setSavedDimensions({ width, height });
          setWalls(ownWalls);
          setSavedWalls(ownWalls);
          setNotice(layout ? "Your hall plan loaded." : "Set your space dimensions, draw its walls, then add event items.");
        }
      } catch (loadError) {
        if (active) setError(loadError.message || "Could not load the floor plan.");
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
    const socket = io(API_URL.replace(/\/api$/, ""), { auth: { token: getToken() } });

    const refreshRequests = () => {
      if (isHotelMode) {
        getHotelHandoffRequests("pending")
          .then((response) => setHotelHandoffs(Array.isArray(response.data) ? response.data : []))
          .catch((socketError) => setError(socketError.message || "Could not refresh hotel handoffs."));
      } else {
        getEventHandoffRequests(eventId)
          .then((response) => setHandoffRequests(Array.isArray(response.data) ? response.data : []))
          .catch((socketError) => setError(socketError.message || "Could not refresh handoff requests."));
      }
    };

    socket.on("layout.handoff.requested", refreshRequests);
    socket.on("layout.handoff.responded", refreshRequests);
    return () => socket.disconnect();
  }, [eventId, isAssignedHotelAdmin, isHotelMode]);

  function setDirtyAndClearMessage() {
    setDirty(true);
    setError("");
    setNotice("");
  }

  function handleWallCreate(points) {
    if (!wallEditingAllowed || !canvasReady) return;
    const width = canvasWidth;
    const height = canvasHeight;
    const bounded = {
      x1: Math.max(0, Math.min(points.x, width)),
      y1: Math.max(0, Math.min(points.y, height)),
      x2: Math.max(0, Math.min(points.x2, width)),
      y2: Math.max(0, Math.min(points.y2, height)),
    };
    const newWall = {
      id: crypto.randomUUID(),
      ...bounded,
      lengthMeters: Number(wallLengthMeters(bounded).toFixed(2)),
    };
    if (newWall.lengthMeters <= 0) return;
    setWalls((previous) => [...previous, newWall]);
    setSelectedWallId(newWall.id);
    setSelectedObjectId(null);
    setDirtyAndClearMessage();
  }

  function handleWallUpdate(wallId, updates) {
    if (!wallEditingAllowed) return;
    setWalls((previous) => previous.map((wall) => {
      if (wall.id !== wallId) return wall;
      const next = {
        ...wall,
        ...updates,
        x1: Math.max(0, Math.min(updates.x1 ?? wall.x1, canvasWidth)),
        y1: Math.max(0, Math.min(updates.y1 ?? wall.y1, canvasHeight)),
        x2: Math.max(0, Math.min(updates.x2 ?? wall.x2, canvasWidth)),
        y2: Math.max(0, Math.min(updates.y2 ?? wall.y2, canvasHeight)),
      };
      return { ...next, lengthMeters: Number(wallLengthMeters(next).toFixed(2)) };
    }));
    setDirtyAndClearMessage();
  }

  function handleWallLengthChange(value) {
    if (!selectedWall || !wallEditingAllowed) return;
    const requestedLength = Number(value);
    if (!Number.isFinite(requestedLength) || requestedLength <= 0) return;
    const dx = selectedWall.x2 - selectedWall.x1;
    const dy = selectedWall.y2 - selectedWall.y1;
    const angle = Math.atan2(dy, dx);
    const distance = requestedLength * PIXELS_PER_METER;
    const x2 = selectedWall.x1 + Math.cos(angle) * distance;
    const y2 = selectedWall.y1 + Math.sin(angle) * distance;
    if (x2 < 0 || x2 > canvasWidth || y2 < 0 || y2 > canvasHeight) {
      setError("That wall length would extend beyond the room boundary.");
      return;
    }
    handleWallUpdate(selectedWall.id, { x2, y2 });
  }

  function handleObjectPlace(position) {
    if (!placementItem || !eventLayoutEditable) return;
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
    setSelectedWallId(null);
    setPlacementItem(null);
    setDirtyAndClearMessage();
  }

  function handleObjectUpdate(objectId, updates) {
    if (!eventLayoutEditable) return;
    setObjects((previous) => previous.map((object) =>
      object.id === objectId
        ? clampToCanvas({ ...object, ...updates }, canvasWidth, canvasHeight)
        : object,
    ));
    setDirtyAndClearMessage();
  }

  function handleDeleteSelected() {
    if (selectedWall && wallEditingAllowed) {
      setWalls((previous) => previous.filter((wall) => wall.id !== selectedWall.id));
      setSelectedWallId(null);
      setDirtyAndClearMessage();
      return;
    }
    if (selectedObject && eventLayoutEditable) {
      setObjects((previous) => previous.filter((object) => object.id !== selectedObject.id));
      setSelectedObjectId(null);
      setDirtyAndClearMessage();
    }
  }

  function handleDuplicateObject() {
    if (!selectedObject || !eventLayoutEditable) return;
    const duplicate = clampToCanvas({
      ...selectedObject,
      id: crypto.randomUUID(),
      x: selectedObject.x + 40,
      y: selectedObject.y + 40,
    }, canvasWidth, canvasHeight);
    setObjects((previous) => [...previous, duplicate]);
    setSelectedObjectId(duplicate.id);
    setDirtyAndClearMessage();
  }

  async function verifySelectedHallAvailability() {
    if (!isHotelEvent || !selectedHallId) throw new Error("Select an available hall before saving the floor plan.");
    const venueId = eventInfo.venueId?._id || eventInfo.venueId;
    const response = await getHotelHallAvailability(venueId, eventId);
    const halls = response.data?.halls || [];
    setAvailableHalls(halls);
    const selected = halls.find((hall) => String(hall._id) === String(selectedHallId));
    if (!selected?.available) {
      throw new Error(selected?.reason
        ? `The selected hall is no longer available: ${selected.reason}.`
        : "The selected hall is no longer available. Choose another hall.");
    }
  }

  async function saveEventHallSelection() {
    if (!isHotelEvent || !selectedHallId) return;
    await verifySelectedHallAvailability();
    if (String(eventHallId) === String(selectedHallId)) return;
    const response = await setEventHall(eventId, selectedHallId);
    setEventInfo(response.data);
  }

  async function persistLayout() {
    if (!validMeters(widthMeters) || !validMeters(heightMeters)) {
      throw new Error("Enter valid room width and height in metres.");
    }

    if (isHotelMode) {
      if (walls.length < 3) throw new Error("Draw at least three wall segments to outline the hall.");
      const response = await saveHallLayout(hotelId, hallId, {
        widthMeters: validMeters(widthMeters),
        heightMeters: validMeters(heightMeters),
        walls: walls.map(toLayoutWall),
      });
      const data = response.data || {};
      const saved = (data.walls || []).map(toCanvasWall);
      setWalls(saved);
      setSavedWalls(saved);
      setSavedDimensions({ width: widthMeters, height: heightMeters });
      setDirty(false);
      return data;
    }

    if (isHotelEvent) {
      if (!selectedHallId) throw new Error("Select an available hall before saving the floor plan.");
      if (!hotelMapReady) throw new Error("The hotel must save this hall's wall plan before event items can be added.");
      await saveEventHallSelection();
    } else if (walls.length < 3 && objects.length > 0) {
      throw new Error("Draw at least three walls before adding or saving event items.");
    }

    const payload = {
      venueId: isHotelEvent ? (eventInfo.venueId?._id || eventInfo.venueId) : null,
      hallId: isHotelEvent ? selectedHallId : null,
      canvasWidth,
      canvasHeight,
      items: objects.map(toLayoutItem),
      ...(isOwnEvent ? {
        widthMeters: validMeters(widthMeters),
        heightMeters: validMeters(heightMeters),
        walls: walls.map(toLayoutWall),
      } : {}),
    };
    const response = layoutId && savedLayoutStatus !== "sent"
      ? await updateEventLayout(eventId, layoutId, payload)
      : await createEventLayout(eventId, payload);
    const data = response.data || {};
    const saved = (data.items || []).map(toCanvasObject);
    setLayoutId(data._id || layoutId);
    setSavedLayoutId(data._id || layoutId);
    setLayoutStatus(data.status || "draft");
    setSavedLayoutStatus(data.status || "draft");
    setObjects(saved);
    setSavedObjects(saved);
    if (isOwnEvent) {
      const savedHallWalls = (data.walls || []).map(toCanvasWall);
      setWalls(savedHallWalls);
      setSavedWalls(savedHallWalls);
      setSavedDimensions({ width: widthMeters, height: heightMeters });
    }
    if (isHotelEvent) {
      setSavedHallId(selectedHallId);
      setSavedBaseWalls(baseWalls);
      setSavedHallInfo(hallInfo);
      setSavedDimensions({ width: widthMeters, height: heightMeters });
    }
    setDirty(false);
    return data;
  }

  async function handleSave() {
    if (!layoutCanSave || busy || loading) return;
    setSaving(true);
    setError("");
    setNotice("");
    try {
      await persistLayout();
      setNotice(isHotelMode ? "Hall wall plan saved." : "Floor plan draft saved.");
    } catch (saveError) {
      setError(saveError.message || "Could not save the floor plan.");
    } finally {
      setSaving(false);
    }
  }

  function handleDiscard() {
    if (!dirty || busy || !canEdit) return;
    setWalls(savedWalls);
    setObjects(savedObjects);
    if (isHotelEvent) {
      setSelectedHallId(savedHallId);
      setBaseWalls(savedBaseWalls);
      setHallInfo(savedHallInfo);
      setLayoutId(savedLayoutId);
    }
    setWidthMeters(savedDimensions.width);
    setHeightMeters(savedDimensions.height);
    setLayoutStatus(savedLayoutStatus);
    setSelectedWallId(null);
    setSelectedObjectId(null);
    setPlacementItem(null);
    setWallMode(false);
    setDirty(false);
    setError("");
    setNotice("Unsaved changes discarded.");
  }

  async function handleSendToHotel() {
    if (!isHotelEvent || !canEdit || busy || !layoutId && !objects.length) return;
    setSending(true);
    setError("");
    setNotice("");
    try {
      await verifySelectedHallAvailability();
      const saved = dirty || !layoutId ? await persistLayout() : { _id: layoutId };
      const sendId = saved?._id || layoutId;
      if (!sendId) throw new Error("Save the floor plan before sending it.");
      const response = await sendEventLayout(eventId, sendId);
      setLayoutId(response.data?._id || sendId);
      setLayoutStatus("sent");
      setSavedLayoutStatus("sent");
      setNotice("The event floor plan was sent to the hotel.");
    } catch (sendError) {
      setError(sendError.message || "Could not send the floor plan to the hotel.");
    } finally {
      setSending(false);
    }
  }

  async function handleEmailPlan() {
    if (!isOwnEvent || !canEdit || busy) return;
    setEmailing(true);
    setError("");
    setNotice("");
    try {
      const saved = dirty || !layoutId ? await persistLayout() : { _id: layoutId };
      const savedId = saved?._id || layoutId;
      if (!savedId) throw new Error("Save your floor plan before emailing it.");
      await emailEventLayout(eventId, savedId, emailRecipient);
      setNotice(`Floor plan emailed to ${emailRecipient.trim()}.`);
    } catch (emailError) {
      setError(emailError.message || "Could not email the floor plan.");
    } finally {
      setEmailing(false);
    }
  }

  async function handleSelectHall(nextHallId) {
    if (!nextHallId || String(nextHallId) === String(selectedHallId)) return;
    const hall = availableHalls.find((item) => String(item._id) === String(nextHallId));
    if (!hall?.available) return;
    if (objects.length && !window.confirm("Changing halls clears this draft's furniture positions. Continue?")) return;
    setLoadingHall(true);
    setError("");
    setNotice("");
    try {
      const venueId = eventInfo.venueId?._id || eventInfo.venueId;
      const response = await getHallLayout(venueId, nextHallId, eventId);
      const data = response.data || {};
      const width = positiveText(data.widthMeters ?? data.hall?.width);
      const height = positiveText(data.heightMeters ?? data.hall?.height);
      setSelectedHallId(String(nextHallId));
      setHallInfo(data.hall || hall);
      setBaseWalls((data.walls || []).map(toCanvasWall));
      setWidthMeters(width);
      setHeightMeters(height);
      setObjects([]);
      setLayoutId(null);
      setLayoutStatus("draft");
      setSelectedObjectId(null);
      setSelectedWallId(null);
      setPlacementItem(null);
      setDirty(true);
      setNotice(data.exists ? "Hall loaded. Add furniture to the hotel wall plan." : "This hall has no saved wall plan yet.");
    } catch (selectError) {
      setError(selectError.message || "Could not load the selected hall.");
    } finally {
      setLoadingHall(false);
    }
  }

  async function handleRequestHandoff() {
    if (!canRequestHandoff || busy || latestHandoff?.status === "pending") return;
    setRequestingHandoff(true);
    setError("");
    setNotice("");
    try {
      if (dirty || !layoutId) await persistLayout();
      const response = await createHandoffRequest(eventId, handoffNote.trim());
      if (response.data) setHandoffRequests((previous) => [response.data, ...previous]);
      setHandoffNote("");
      setNotice("Hotel review requested.");
    } catch (handoffError) {
      setError(handoffError.message || "Could not request hotel review.");
    } finally {
      setRequestingHandoff(false);
    }
  }

  async function handleHandoffResponse(requestId, decision) {
    if (!isAssignedHotelAdmin || busy) return;
    setRespondingHandoffId(requestId);
    setError("");
    setNotice("");
    try {
      await respondToHotelHandoffRequest(requestId, decision);
      setHotelHandoffs((previous) => previous.filter((request) => String(request._id) !== String(requestId)));
      setNotice(`Handoff ${decision === "accept" ? "accepted" : "rejected"}.`);
    } catch (handoffError) {
      setError(handoffError.message || "Could not update hotel review.");
    } finally {
      setRespondingHandoffId(null);
    }
  }

  const headerTitle = isHotelMode ? "Hall Wall Planner" : "Event Floor Planner";
  const workspaceLabel = isHotelMode ? hallInfo?.name || "Hotel hall" : eventInfo?.title || "Event";
  const countByCategory = useMemo(() => ({
    tables: objects.filter((object) => object.category === "table").length,
    seating: objects.filter((object) => object.category === "seating").length,
    venue: objects.filter((object) => object.category === "venue").length,
  }), [objects]);

  return (
    <div className="fp-app">
      <main className="fp-main">
        <header className="fp-header">
          <div className="fp-breadcrumb">
            <Link to="/">EventFlow</Link><span>/</span><span>{headerTitle}</span>
          </div>
          <div className="fp-header-actions">
            <button type="button" className="fp-btn fp-btn-secondary" onClick={handleDiscard} disabled={!dirty || busy || loading}>Discard draft changes</button>
            {!isHotelMode && isHotelEvent && (
              <button type="button" className="fp-btn fp-btn-secondary" onClick={handleSendToHotel} disabled={!eventLayoutEditable || busy || loading || objects.length === 0}>
                {sending ? "Sending..." : "Send to Hotel"}
              </button>
            )}
            <button type="button" className="fp-btn fp-btn-primary" onClick={handleSave} disabled={!layoutCanSave || busy || loading}>
              {saving ? "Saving..." : isHotelMode ? "Save Hall Walls" : "Save Draft"}
            </button>
          </div>
        </header>

        <div className="fp-content">
          <section className="fp-page-heading">
            <div>
              <h1>{headerTitle}</h1>
              <p>{isHotelMode
                ? "Draw the permanent hall outline and enter its real dimensions. Hotel layouts contain walls only."
                : "Load a hotel's saved walls or draw your own space, then arrange event items."}</p>
            </div>
            <span className="fp-draft-badge">{loading ? "Loading" : dirty ? "Unsaved changes" : layoutStatus === "sent" ? "Sent" : "Saved"}</span>
          </section>

          <section className="fp-event-summary">
            <div className="fp-summary-item"><span>{isHotelMode ? "HOTEL" : "EVENT"}</span><strong>{workspaceLabel}</strong></div>
            <div className="fp-summary-item"><span>{isHotelMode ? "HALL" : "VENUE"}</span><strong>{isHotelMode ? hallInfo?.name || hallId : isHotelEvent ? hallInfo?.name || "Select a hall" : "Your own place"}</strong></div>
            <div className="fp-summary-item"><span>ROOM SIZE</span><strong>{canvasReady ? `${widthMeters} m × ${heightMeters} m` : "Dimensions required"}</strong></div>
            <div className="fp-summary-item"><span>{isHotelMode ? "WALLS" : "EVENT ITEMS"}</span><strong>{isHotelMode ? walls.length : objects.length}</strong></div>
          </section>

          {(error || notice) && (
            <section className={`fp-mode-notice ${error ? "fp-error" : "event-notice"}`} role={error ? "alert" : "status"}>
              <span className="fp-notice-icon">{error ? "!" : "i"}</span>
              <div><strong>{error ? "Action needed" : "Status"}</strong><p>{error || notice}</p></div>
            </section>
          )}

          {isHotelEvent && (
            <section className="fp-panel fp-room-controls">
              <label>
                <span>Available hall for {eventInfo?.date ? new Date(eventInfo.date).toLocaleDateString() : "event date"}</span>
                <select value={selectedHallId} onChange={(event) => handleSelectHall(event.target.value)} disabled={!canEdit || loadingHall || busy}>
                  <option value="">Select an available hall</option>
                  {availableHalls.map((hall) => (
                    <option key={hall._id} value={hall._id} disabled={!hall.available && String(hall._id) !== String(selectedHallId)}>
                      {hall.name} · {hall.capacity ?? "Capacity not set"} seats{hall.available ? "" : ` · ${hall.reason}`}
                    </option>
                  ))}
                </select>
              </label>
              <p>{loadingHall ? "Loading hall walls..." : "Availability checks hall status, capacity, event bookings, and hotel bookings for this event date."}</p>
            </section>
          )}

          {(isHotelMode || isOwnEvent) && (
            <section className="fp-panel fp-room-controls">
              <label>
                <span>Hall width (metres)</span>
                <input type="number" min="1" max="500" step="0.1" value={widthMeters} onChange={(event) => { setWidthMeters(event.target.value); setDirtyAndClearMessage(); }} disabled={!canEdit || busy} required />
              </label>
              <label>
                <span>Hall height (metres)</span>
                <input type="number" min="1" max="500" step="0.1" value={heightMeters} onChange={(event) => { setHeightMeters(event.target.value); setDirtyAndClearMessage(); }} disabled={!canEdit || busy} required />
              </label>
              <p>Wall lengths are measured in metres; the plan uses this scale for the grid and event objects.</p>
            </section>
          )}

          <section className="fp-workspace" id="planner">
            {isHotelMode || isOwnEvent ? (
              <aside className="fp-panel fp-palette">
                <div className="fp-panel-heading">
                  <h2>{wallEditingAllowed ? "Hall Outline" : "Hall Walls"}</h2>
                  <p>{wallEditingAllowed ? "Draw wall segments on the scaled room plan" : "Hotel-owned wall plan"}</p>
                </div>
                {wallEditingAllowed && (
                  <>
                    <button type="button" className={`fp-palette-item${wallMode ? " active" : ""}`} onClick={() => { setWallMode(true); setPlacementItem(null); setSelectedObjectId(null); }} disabled={!canvasReady || busy}>
                      <span className="fp-palette-icon">╱</span><span>Draw wall</span><span className="fp-palette-add">+</span>
                    </button>
                    {selectedWall && (
                      <div className="fp-wall-properties">
                        <label>
                          Wall length (m)
                          <input
                            type="number"
                            min="0.1"
                            step="0.1"
                            value={wallLengthInput}
                            onChange={(event) => setWallLengthInput(event.target.value)}
                            onBlur={() => handleWallLengthChange(wallLengthInput)}
                            disabled={busy}
                          />
                        </label>
                        <button type="button" className="fp-tool fp-delete-tool" onClick={handleDeleteSelected} disabled={busy}>Delete wall</button>
                      </div>
                    )}
                    <div className="fp-palette-tip">
                      <strong>DRAWING</strong>
                      <p>Drag on the plan to add a wall. Select a wall to adjust its measured length or remove it.</p>
                    </div>
                    {isOwnEvent && (
                      <>
                        <div className="fp-panel-heading fp-subheading"><h2>Event items</h2><p>Available after outlining the room</p></div>
                        <div className="fp-palette-list">
                          {PALETTE_ITEMS.map((item) => (
                            <button
                              type="button"
                              className={`fp-palette-item${placementItem?.type === item.type ? " active" : ""}`}
                              key={item.type}
                              onClick={() => {
                                if (walls.length < 3) return;
                                setPlacementItem(item);
                                setWallMode(false);
                                setSelectedWallId(null);
                              }}
                              disabled={!canEdit || walls.length < 3 || !canvasReady}
                            >
                              <span className="fp-palette-icon">{item.icon}</span><span>{item.name}</span><span className="fp-palette-add">+</span>
                            </button>
                          ))}
                        </div>
                      </>
                    )}
                  </>
                )}
              </aside>
            ) : (
              <aside className="fp-panel fp-palette" id="objects">
                <div className="fp-panel-heading"><h2>Event Items</h2><p>Place items inside the selected hall</p></div>
                <div className="fp-palette-list">
                  {PALETTE_ITEMS.map((item) => (
                    <button
                      type="button"
                      className={`fp-palette-item${placementItem?.type === item.type ? " active" : ""}`}
                      key={item.type}
                      onClick={() => {
                        if (!eventLayoutEditable || !hotelMapReady) return;
                        setPlacementItem(item);
                        setWallMode(false);
                        setSelectedWallId(null);
                        setSelectedObjectId(null);
                      }}
                      disabled={!eventLayoutEditable || (isHotelEvent && !hotelMapReady)}
                    >
                      <span className="fp-palette-icon">{item.icon}</span><span>{item.name}</span><span className="fp-palette-add">+</span>
                    </button>
                  ))}
                </div>
                <div className="fp-palette-tip">
                  <strong>{hotelMapReady || isOwnEvent ? "QUICK TIP" : "WALL PLAN REQUIRED"}</strong>
                  <p>{hotelMapReady || isOwnEvent ? "Select an item, then click the plan to place it. Drag to move; select and delete to remove." : "Ask the hotel administrator to draw and save the hall walls first."}</p>
                </div>
              </aside>
            )}

            <section className="fp-panel fp-canvas-panel">
              <div className="fp-canvas-toolbar">
                <div className="fp-tool-group">
                  {!isHotelMode && (
                    <button type="button" className={`fp-tool${!wallMode ? " active" : ""}`} onClick={() => { setWallMode(false); setPlacementItem(null); }} aria-pressed={!wallMode}>Select</button>
                  )}
                  {wallEditingAllowed && (
                    <button type="button" className={`fp-tool${wallMode ? " active" : ""}`} onClick={() => { setWallMode(true); setPlacementItem(null); }} aria-pressed={wallMode}>Draw walls</button>
                  )}
                  <button type="button" className={`fp-tool${showGrid ? " active" : ""}`} onClick={() => setShowGrid((value) => !value)} aria-pressed={showGrid}>1 m grid</button>
                </div>
                <div className="fp-tool-group">
                  <button type="button" className="fp-tool" onClick={() => setZoom((value) => Math.max(0.5, Number((value - 0.1).toFixed(2))))} title="Zoom out">−</button>
                  <button type="button" className="fp-tool" onClick={() => setZoom(1)} title="Reset zoom">{Math.round(zoom * 100)}%</button>
                  <button type="button" className="fp-tool" onClick={() => setZoom((value) => Math.min(2, Number((value + 0.1).toFixed(2))))} title="Zoom in">+</button>
                </div>
                {!isHotelMode && (
                  <div className="fp-tool-group">
                    <button type="button" className="fp-tool" onClick={handleDuplicateObject} disabled={!selectedObject || !eventLayoutEditable}>Duplicate</button>
                    <button type="button" className="fp-tool fp-delete-tool" onClick={handleDeleteSelected} disabled={(!selectedObject && !selectedWall) || !eventLayoutEditable}>Delete</button>
                  </div>
                )}
              </div>

              {loading ? (
                <div className="fp-canvas-loading" role="status">Loading floor plan…</div>
              ) : !canvasReady ? (
                <div className="fp-empty-canvas">Enter the hall dimensions to open the scaled plan.</div>
              ) : isHotelEvent && !hotelMapReady ? (
                <div className="fp-empty-canvas">The selected hall does not have a saved wall plan yet.</div>
              ) : (
                <FloorPlanCanvas
                  objects={isHotelMode ? [] : objects}
                  walls={currentWalls}
                  wallsEditable={wallEditingAllowed}
                  objectsEditable={eventLayoutEditable}
                  wallMode={wallMode}
                  selectedWallId={selectedWallId}
                  onWallSelect={(id) => { setSelectedWallId(id); setSelectedObjectId(null); }}
                  onWallCreate={handleWallCreate}
                  onWallUpdate={handleWallUpdate}
                  selectedObjectId={selectedObjectId}
                  placementItem={placementItem}
                  onObjectSelect={(id) => { setSelectedObjectId(id); setSelectedWallId(null); }}
                  onCanvasPlace={handleObjectPlace}
                  onCanvasDeselect={() => { setSelectedObjectId(null); setSelectedWallId(null); }}
                  onObjectUpdate={handleObjectUpdate}
                  canvasWidth={canvasWidth}
                  canvasHeight={canvasHeight}
                  zoom={zoom}
                  showGrid={showGrid}
                  panMode={false}
                />
              )}
              <div className="fp-canvas-footer">
                <div className="fp-legend">
                  <span><i className="legend-wall" /> Hall walls</span>
                  {!isHotelMode && <span><i className="legend-purple" /> Event items</span>}
                </div>
                <span>{canvasReady ? `${widthMeters} m × ${heightMeters} m` : "Room dimensions not set"}</span>
              </div>
            </section>

            <aside className="fp-right-column">
              <section className="fp-panel fp-details-panel">
                <div className="fp-panel-heading"><h2>Plan details</h2><p>{workspaceLabel}</p></div>
                <div className="fp-detail-row"><span>Editing mode</span><strong>{canEdit ? "Editable" : "Read only"}</strong></div>
                <div className="fp-detail-row"><span>Walls</span><strong>{currentWalls.length}</strong></div>
                {!isHotelMode && (
                  <>
                    <div className="fp-detail-row"><span>Tables</span><strong>{countByCategory.tables}</strong></div>
                    <div className="fp-detail-row"><span>Chairs</span><strong>{countByCategory.seating}</strong></div>
                    <div className="fp-detail-row"><span>Other items</span><strong>{countByCategory.venue}</strong></div>
                    <div className="fp-detail-row"><span>Draft status</span><strong>{layoutStatus === "sent" ? "Sent" : "Draft"}</strong></div>
                  </>
                )}
                {selectedObject && (
                  <>
                    <div className="fp-detail-row"><span>Selected item</span><strong>{selectedObject.name}</strong></div>
                    <div className="fp-detail-row"><span>Size</span><strong>{(selectedObject.width / PIXELS_PER_METER).toFixed(1)} × {(selectedObject.height / PIXELS_PER_METER).toFixed(1)} m</strong></div>
                  </>
                )}
                {selectedWall && <div className="fp-detail-row"><span>Selected wall</span><strong>{wallLengthMeters(selectedWall).toFixed(2)} m</strong></div>}
              </section>

              {isOwnEvent && (
                <section className="fp-panel fp-details-panel">
                  <div className="fp-panel-heading"><h2>Email this plan</h2><p>Send the saved floor plan as a JSON attachment</p></div>
                  <label className="fp-field-label" htmlFor="fp-email">Recipient email</label>
                  <input id="fp-email" type="email" value={emailRecipient} onChange={(event) => setEmailRecipient(event.target.value)} disabled={busy || !canEdit} />
                  <button type="button" className="fp-btn fp-btn-secondary fp-full-button" onClick={handleEmailPlan} disabled={!canEdit || busy || loading || !emailRecipient.trim() || walls.length < 3}>
                    {emailing ? "Emailing..." : "Save and email plan"}
                  </button>
                </section>
              )}

              {isHotelEvent && (
                <section className="fp-panel fp-details-panel">
                  <div className="fp-panel-heading"><h2>Hotel handoff</h2><p>Send the saved event layout or ask for review</p></div>
                  <div className="fp-detail-row"><span>Latest review</span><strong>{latestHandoff?.status || "None"}</strong></div>
                  {canRequestHandoff && (
                    <>
                      <label className="fp-field-label" htmlFor="fp-handoff-note">Note to hotel (optional)</label>
                      <textarea id="fp-handoff-note" className="fp-handoff-note" value={handoffNote} onChange={(event) => setHandoffNote(event.target.value)} maxLength={500} disabled={busy} />
                      <button type="button" className="fp-btn fp-btn-secondary fp-full-button" onClick={handleRequestHandoff} disabled={busy || !layoutId || latestHandoff?.status === "pending"}>
                        {requestingHandoff ? "Requesting..." : "Request hotel review"}
                      </button>
                    </>
                  )}
                </section>
              )}

              {isHotelMode && isAssignedHotelAdmin && (
                <section className="fp-panel fp-details-panel">
                  <div className="fp-panel-heading"><h2>Pending handoffs</h2><p>Organizer layout review requests</p></div>
                  {hotelHandoffs.length === 0 ? <p className="fp-handoff-text">No pending requests.</p> : hotelHandoffs.map((request) => (
                    <div className="fp-handoff-item" key={request._id}>
                      <strong>{request.eventTitle || "Event layout"}</strong>
                      <p className="fp-handoff-text">{request.organizerName || "Organizer"}{request.guestCount ? ` · ${request.guestCount} guests` : ""}</p>
                      {request.note && <p className="fp-handoff-text">{request.note}</p>}
                      <div className="fp-handoff-actions">
                        <button type="button" className="fp-handoff-action accept" onClick={() => handleHandoffResponse(request._id, "accept")} disabled={busy}>Accept</button>
                        <button type="button" className="fp-handoff-action reject" onClick={() => handleHandoffResponse(request._id, "reject")} disabled={busy}>Reject</button>
                      </div>
                    </div>
                  ))}
                </section>
              )}

              {wallEditingAllowed && (
                <section className="fp-panel fp-details-panel">
                  <div className="fp-panel-heading"><h2>Canvas settings</h2></div>
                  <div className="fp-setting-row"><span>Show metre grid</span><button type="button" className={`fp-setting-toggle${showGrid ? " active" : ""}`} onClick={() => setShowGrid((value) => !value)}>{showGrid ? "On" : "Off"}</button></div>
                  <div className="fp-setting-row"><span>Zoom</span><strong>{Math.round(zoom * 100)}%</strong></div>
                </section>
              )}
            </aside>
          </section>
        </div>
      </main>
    </div>
  );
}

export default FloorPlanner;
