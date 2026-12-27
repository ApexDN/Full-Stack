import React, { useCallback, useEffect, useState } from 'react';
import { io } from 'socket.io-client';
import { API_URL, authHeaders, getToken } from '../auth.js';

export default function HandoffQueue() {
  const [rows, setRows] = useState(null);
  const [error, setError] = useState('');

  const load = useCallback(async () => {
    try {
      const res = await fetch(`${API_URL}/hotel/handoffs`, { headers: authHeaders() });
      const body = await res.json();
      if (!res.ok) throw new Error(body.message);
      setRows(body.data);
      setError('');
    } catch (err) {
      setError(err.message);
    }
  }, []);

  const respond = async (requestId, decision) => {
    try {
      const res = await fetch(`${API_URL}/hotel/handoff-requests/${requestId}/${decision}`, {
        method: 'PATCH',
        headers: authHeaders(),
      });
      const body = await res.json();
      if (!res.ok) throw new Error(body.message);
      await load();
    } catch (err) {
      setError(err.message);
    }
  };

  useEffect(() => {
    load();
    const socket = io(API_URL.replace(/\/api\/?$/, ''), { auth: { token: getToken() } });
    socket.on('layout.sent', load);
    socket.on('layout.handoff.requested', load);
    return () => socket.disconnect();
  }, [load]);

  if (error) return <div role="alert">{error} <button onClick={load}>Retry</button></div>;
  if (!rows) return <p>Loading handoffs…</p>;
  if (!rows.length) return <p>No floor plans received yet.</p>;

  return (
    <div style={{ overflowX: 'auto' }}>
      <table style={{ width: '100%', textAlign: 'left' }}>
        <thead>
          <tr>{['Event', 'Date', 'Hall', 'Guests', 'Menu', 'Floor plan', 'Status', 'Received'].map((h) => <th key={h}>{h}</th>)}</tr>
        </thead>
        <tbody>
          {rows.map((r) => (
            <tr key={r.id}>
              <td>{r.eventName}</td>
              <td>{r.eventDate ? r.eventDate.slice(0, 10) : '—'}</td>
              <td>{r.hall ?? '—'}</td>
              <td>{r.guestCount ?? '—'}</td>
              <td>{r.menu ?? '—'}</td>
              <td>
                <details>
                  <summary>{r.items.length} items</summary>
                  <ul>{r.items.map((i) => <li key={i.id}>{i.label || i.type}</li>)}</ul>
                </details>
              </td>
              <td>
                {r.status}
                {r.status === 'pending' && (
                  <div className="flex gap-2 mt-1">
                    <button className="text-[#C5FE32] underline" onClick={() => respond(r.requestId, 'accept')}>Accept</button>
                    <button className="text-red-400 underline" onClick={() => respond(r.requestId, 'reject')}>Reject</button>
                  </div>
                )}
              </td>
              <td>{new Date(r.receivedAt).toLocaleString()}</td>
            </tr>
          ))}
        </tbody>
      </table>
    </div>
  );
}
