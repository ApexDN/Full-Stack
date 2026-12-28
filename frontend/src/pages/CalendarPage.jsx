import React from 'react';
import { Link } from 'react-router-dom';

export default function CalendarPage() {
  return (
    <div style={{ padding: 32, color: '#E8DFEE' }}>
      <p style={{ margin: 0, color: '#CCC3D8', fontSize: 13 }}>Workspace / Calendar</p>
      <h1 style={{ margin: '8px 0 6px', fontSize: 40, fontFamily: 'Outfit, sans-serif' }}>Calendar</h1>
      <p style={{ color: '#CCC3D8' }}>Calendar view is coming soon. Use the dashboard and live console for now.</p>
      <Link to="/" style={{ color: '#C5FE32' }}>Back to Dashboard</Link>
    </div>
  );
}
