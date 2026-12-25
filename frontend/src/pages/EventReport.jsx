import React, { useCallback, useEffect, useState } from 'react';
import { useParams } from 'react-router-dom';
import { API_URL, authHeaders } from '../auth.js';

const money = (n) => `LKR ${n.toLocaleString()}`;
const day = (d) => (d ? new Date(d).toLocaleDateString(undefined, { timeZone: 'UTC' }) : 'Not set');

export default function EventReport() {
  const { eventId } = useParams();
  const [report, setReport] = useState(null);
  const [error, setError] = useState('');

  const load = useCallback(async () => {
    setError('');
    setReport(null);
    try {
      const res = await fetch(`${API_URL}/events/${eventId}/report`, { headers: authHeaders() });
      const body = await res.json();
      if (!res.ok) throw new Error(body.message);
      setReport(body.data);
    } catch (err) {
      setError(err.message);
    }
  }, [eventId]);
  useEffect(() => { load(); }, [load]);

  if (error) return <main className="page"><p role="alert">{error}</p><button className="btn" onClick={load}>Retry</button></main>;
  if (!report) return <main className="page">Loading report…</main>;

  const { event, venue, tickets, performerBookings: bookings, finance, floorPlan, cues } = report;
  const bookingLine = bookings ? `${bookings.confirmed} confirmed of ${bookings.total}` : 'Not available';
  const sections = [
    ['Event', [['Date', day(event.date)], ['Status', event.status]]],
    ['Venue', [['Hotel', venue.hotel ?? 'Not available'], ['Location', venue.location ?? 'Not available'], ['Hall', venue.hall ?? 'Not available'], ['Expected guests', venue.guestCount ?? 0], ['Floor plan', floorPlan ? `${(floorPlan.items || []).length} items, sent ${day(floorPlan.sentAt)}` : 'Not submitted']]],
    ['Tickets and bookings', [['Tickets sold', `${tickets.sold} of ${tickets.capacity}`], ['Check-ins', tickets.checkIns ?? 'Not available'], ['Performer bookings', bookingLine]]],
    ['Finance', [['Ticket revenue', money(finance.revenue || 0)], ['Expenses', money(finance.expenses || 0)], [(finance.profit || 0) < 0 ? 'Loss' : 'Profit', money(Math.abs(finance.profit || 0))]]],
    ['Cue log', cues && cues.length ? cues.map((c) => [c.title, `${new Date(c.startTime).toLocaleString()} (${c.status})`]) : [['Cues', 'None recorded']]],
  ];

  const download = () => {
    const quote = (v) => `"${String(v ?? 'Not available').replace(/^[=+\-@]/, "'$&").replace(/"/g, '""')}"`;
    const csv = sections.flatMap(([name, rows]) => rows.map((r) => [name, ...r].map(quote).join(','))).join('\n');
    const link = document.createElement('a');
    link.href = URL.createObjectURL(new Blob([csv], { type: 'text/csv' }));
    link.download = `event-report-${eventId}.csv`;
    link.click();
    URL.revokeObjectURL(link.href);
  };

  return (
    <main className="page">
      <style>{'@media print { nav, .no-print { display: none !important; } }'}</style>
      <h1>{event.title} report</h1>
      <p className="no-print">
        <button className="btn" onClick={() => window.print()}>Print</button>{' '}
        <button className="btn btn-secondary" onClick={download}>Download CSV</button>
      </p>
      {sections.map(([name, rows], i) => (
        <section key={name}>
          <h2>{name}</h2>
          <table style={{ width: '100%', borderCollapse: 'collapse' }}>
            <tbody>
              {rows.map(([label, value], j) => (
                <tr key={`${i}-${j}`} style={{ borderBottom: '1px solid #8884' }}>
                  <th style={{ textAlign: 'left', padding: 8, width: '40%' }}>{label}</th>
                  <td style={{ padding: 8 }}>{value ?? 'Not available'}</td>
                </tr>
              ))}
            </tbody>
          </table>
        </section>
      ))}
    </main>
  );
}
