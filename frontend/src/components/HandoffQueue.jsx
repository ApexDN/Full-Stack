
import React, { useCallback, useEffect, useState } from 'react';
import { io } from 'socket.io-client';
import { API_URL, authHeaders, getToken } from '../auth.js';
import '../hotel.css';

export default function HandoffQueue() {
  const [rows, setRows] = useState(null);
  const [error, setError] = useState('');

  const load = useCallback(async () => {
    try {
      const res = await fetch(`${API_URL}/hotel/handoffs`, {
        headers: authHeaders(),
      });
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
      const res = await fetch(
        `${API_URL}/hotel/handoff-requests/${requestId}/${decision}`,
        {
          method: 'PATCH',
          headers: authHeaders(),
        }
      );
      const body = await res.json();
      if (!res.ok) throw new Error(body.message);
      await load();
    } catch (err) {
      setError(err.message);
    }
  };

  useEffect(() => {
    load();

    const socket = io(API_URL.replace(/\/api\/?$/, ''), {
      auth: { token: getToken() },
    });

    socket.on('layout.sent', load);
    socket.on('layout.handoff.requested', load);

    return () => socket.disconnect();
  }, [load]);

  if (error) {
    return (
      <div className="hotel-ui bg-[#1E1A24] border border-[#4A4455] rounded-xl p-5" role="alert">
        <p className="text-red-400 mb-3">{error}</p>
        <button
          className="border border-[#4A4455] rounded-lg px-4 py-2 text-sm"
          onClick={load}
        >
          Retry
        </button>
      </div>
    );
  }

  if (!rows) {
    return (
      <div
        className="hotel-ui anim-shimmer bg-[#1E1A24] border border-[#4A4455] rounded-xl p-6"
        role="status"
      >
        Loading handoffs…
      </div>
    );
  }

  if (!rows.length) {
    return (
      <div className="hotel-ui bg-[#1E1A24] border border-[#4A4455] rounded-xl p-6">
        <p className="text-[#968DA1]">No floor plans received yet.</p>
      </div>
    );
  }

  return (
    <div className="hotel-ui bg-[#1E1A24] border border-[#4A4455] rounded-xl p-4 md:p-5">
      <div style={{ overflowX: 'auto' }}>
        <table className="w-full text-left text-sm">
          <thead>
            <tr className="border-b border-[#4A4455] text-[#968DA1]">
              {[
                'Event',
                'Date',
                'Hall',
                'Guests',
                'Menu',
                'Floor plan',
                'Status',
                'Received',
              ].map((h) => (
                <th key={h} className="p-3 font-medium whitespace-nowrap">
                  {h}
                </th>
              ))}
            </tr>
          </thead>

          <tbody>
            {rows.map((r) => (
              <tr
                key={r.id}
                className="border-b border-[#4A4455] last:border-0"
              >
                <td className="p-3">{r.eventName}</td>
                <td className="p-3 whitespace-nowrap">
                  {r.eventDate ? r.eventDate.slice(0, 10) : '—'}
                </td>
                <td className="p-3">{r.hall ?? '—'}</td>
                <td className="p-3">{r.guestCount ?? '—'}</td>
                <td className="p-3">{r.menu ?? '—'}</td>

                <td className="p-3">
                  <details>
                    <summary className="cursor-pointer text-[#D3BBFF]">
                      {r.items.length} items
                    </summary>
                    <ul className="mt-2 space-y-1">
                      {r.items.map((i) => (
                        <li key={i.id}>{i.label || i.type}</li>
                      ))}
                    </ul>
                  </details>
                </td>

                <td className="p-3">
                  <span>{r.status}</span>

                  {r.status === 'pending' && (
                    <div className="flex gap-3 mt-2">
                      <button
                        className="text-[#C5FE32] underline"
                        onClick={() => respond(r.requestId, 'accept')}
                      >
                        Accept
                      </button>

                      <button
                        className="text-red-400 underline"
                        onClick={() => respond(r.requestId, 'reject')}
                      >
                        Reject
                      </button>
                    </div>
                  )}
                </td>

                <td className="p-3 whitespace-nowrap">
                  {new Date(r.receivedAt).toLocaleString()}
                </td>
              </tr>
            ))}
          </tbody>
        </table>
      </div>
    </div>
  );
}
