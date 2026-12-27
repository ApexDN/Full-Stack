import React from "react";

export default function CanvasSettingsPanel({ showGrid, zoom, onToggleGrid, onZoom }) {
  return (
    <section className="fp-panel fp-details-panel" id="settings">
      <div className="fp-panel-heading">
        <h2>Canvas Settings</h2>
        <p>Workspace display preferences</p>
      </div>
      <div className="fp-setting-row">
        <span>Show Grid</span>
        <button
          type="button"
          className={`fp-setting-toggle${showGrid ? " active" : ""}`}
          onClick={onToggleGrid}
          aria-pressed={showGrid}
        >
          {showGrid ? "On" : "Off"}
        </button>
      </div>
      <div className="fp-setting-row">
        <span>Zoom</span>
        <div className="fp-setting-zoom">
          <button type="button" className="fp-tool" onClick={() => onZoom(-0.1)} title="Zoom out">−</button>
          <strong>{Math.round(zoom * 100)}%</strong>
          <button type="button" className="fp-tool" onClick={() => onZoom(0.1)} title="Zoom in">+</button>
        </div>
      </div>
    </section>
  );
}
