import React from "react";
import { Link } from "react-router-dom";

export default function FloorPlannerTopBar({
  pageTitle,
  isHotelEvent,
  canEdit,
  readOnlyReason,
  canRequestHandoff,
  handoffReason,
  handoffPending,
  loading,
  busy,
  sending,
  requestingHandoff,
  dirty,
  objectsCount,
  saveLabel,
  onSave,
  onDiscard,
  onSendToHotel,
  onHandoffRequest,
}) {
  return (
    <header className="fp-header">
      <div className="fp-breadcrumb">
        <Link to="/">EventFlow</Link>
        <span>/</span>
        <span>{pageTitle}</span>
      </div>

      <div className="fp-header-actions">
        <button
          className="fp-btn fp-btn-secondary"
          onClick={onDiscard}
          disabled={!canEdit || !dirty || busy || loading}
          title={!canEdit ? readOnlyReason : "Discard unsaved changes"}
        >
          Discard Changes
        </button>
        {isHotelEvent && (
          <>
            <button
              className="fp-btn fp-btn-secondary"
              onClick={onSendToHotel}
              disabled={!canEdit || busy || loading || objectsCount === 0}
              title={!canEdit ? readOnlyReason : "Save and send this layout to the hotel"}
            >
              {sending ? "Sending..." : "Send to Hotel"}
            </button>
            <button
              className="fp-btn fp-btn-secondary"
              onClick={onHandoffRequest}
              disabled={!canRequestHandoff || busy || loading || objectsCount === 0 || handoffPending}
              title={handoffReason}
            >
              {requestingHandoff ? "Requesting..." : "Request Handoff"}
            </button>
          </>
        )}
        <button
          className="fp-btn fp-btn-primary"
          onClick={onSave}
          disabled={!canEdit || busy || loading}
          title={!canEdit ? readOnlyReason : undefined}
        >
          {saveLabel}
        </button>
      </div>
    </header>
  );
}
