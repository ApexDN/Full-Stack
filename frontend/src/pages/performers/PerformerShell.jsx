// Chamika — shared layout wrapper for performer pages.
// Global navigation is provided by GlobalShell.
import React from 'react';

export default function PerformerShell({ title, actions, children }) {
  return (
    <div className="stitch-root" style={{ minHeight: '100%' }}>
      <header className="stitch-topbar" style={{ position: 'sticky', top: 0, zIndex: 5 }}>
        <div className="stitch-crumb">
          <span>Talent &amp; Stage</span>
          <span className="material-symbols-outlined" style={{ fontSize: 16 }}>chevron_right</span>
          <strong>{title}</strong>
        </div>
        {actions ? <div className="stitch-top-actions">{actions}</div> : null}
      </header>
      <main className="stitch-content">{children}</main>
    </div>
  );
}

// Small shared styles for things the Stitch CSS has no class for
export const darkLabel = { display: 'grid', gap: 6, fontSize: 12, fontWeight: 600, color: '#ccc3d8' };
export const primaryBtn = { width: 'auto', marginTop: 0, padding: '8px 20px', color: '#263500', textDecoration: 'none' };
// List row (Dulan's .stitch-task-row is a fixed 6-column grid for the Tasks table, so ours has its own layout)
export const row = {
  display: 'flex', alignItems: 'center', justifyContent: 'space-between', gap: 16,
  padding: '16px 20px', borderBottom: '1px solid #37333d'
};
export const successBox = {
  background: 'rgba(197,254,50,.12)', border: '1px solid #c5fe32', color: '#e8ff8a',
  borderRadius: 8, padding: '10px 12px', fontSize: 13, margin: 0
};
