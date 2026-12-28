import React, { useCallback, useEffect, useState } from 'react';
import { useParams } from 'react-router-dom';
import { API_URL, authHeaders } from '../auth.js';
import '../hotel.css';

// null means the value is missing, which the table shows as "Not available" (not as zero)
const money = (n) => (n == null ? null : `LKR ${Number(n).toLocaleString()}`);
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
      const body = await res.json().catch(() => ({}));
      if (!res.ok || !body.data) throw new Error(body.message || 'Unable to load the report');
      setReport(body.data);
    } catch (err) {
      setError(err.message);
    }
  }, [eventId]);

  useEffect(() => { load(); }, [load]);

  const shell = (content) => (
    <main className="hotel-ui stitch-root min-h-screen bg-[#100D16] text-[#E8DFEE] p-5 md:p-8">
      <div className="max-w-3xl mx-auto space-y-5">{content}</div>
    </main>
  );

  const button = 'border border-[#4A4455] rounded-full px-4 py-2 text-sm';

  if (error) {
    return shell(
      <>
        <p role="alert">{error}</p>
        <button className={button} onClick={load}>Retry</button>
      </>
    );
  }

  if (!report) {
    return shell(
      <div className="anim-shimmer rounded-xl p-6" role="status">
        Loading report…
      </div>
    );
  }

  // Any part of the report can be missing, so never read through null
  const event = report.event ?? {};
  const venue = report.venue ?? {};
  const tickets = report.tickets ?? {};
  const finance = report.finance ?? {};
  const bookings = report.performerBookings;
  const floorPlan = report.floorPlan;
  const cues = (report.cues ?? []).filter(Boolean);

  const sections = [
    ['Event', [['Date', day(event.date)], ['Status', event.status]]],
    ['Venue', [['Hotel', venue.hotel], ['Location', venue.location], ['Hall', venue.hall], ['Expected guests', venue.guestCount], ['Floor plan', floorPlan ? `${floorPlan.items?.length ?? 0} items, sent ${day(floorPlan.sentAt)}` : 'Not submitted']]],
    ['Tickets and bookings', [['Tickets sold', tickets.sold == null ? null : `${tickets.sold} of ${tickets.capacity ?? '?'}`], ['Check-ins', tickets.checkIns], ['Performer bookings', bookings ? `${bookings.confirmed ?? 0} confirmed of ${bookings.total ?? 0}` : null]]],
    ['Finance', [['Ticket revenue (paid, after discounts)', money(finance.revenue)], ['Expenses', money(finance.expenses)], [finance.profit < 0 ? 'Loss' : 'Profit', money(finance.profit == null ? null : Math.abs(finance.profit))]]],
    ['Cue log', cues.length ? cues.map((c) => [c.title ?? 'Untitled cue', `${c.startTime ? new Date(c.startTime).toLocaleString() : 'Time not set'} (${c.status ?? 'No status'})`]) : [['Cues', 'None recorded']]],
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

  return shell(
    <>
      <style>{'@media print { .navbar, .no-print { display: none !important; } .stitch-root { position: static !important; overflow: visible !important; } .hotel-ui, .hotel-ui * { color: #000 !important; background: #fff !important; } }'}</style>

      <h1 className="text-3xl font-bold">{event.title ?? 'Event'} report</h1>

      <p className="no-print flex gap-3">
        <button className={button} onClick={() => window.print()}>Print</button>
        <button className={button} onClick={download}>Download CSV</button>
      </p>

      <div className="anim-stagger space-y-5">
        {sections.map(([name, rows], i) => (
          <section key={name} className="hotel-card bg-[#1E1A24] border border-[#4A4455] rounded-xl p-5">
            <h2 className="text-xl font-semibold text-[#D3BBFF] mb-3">{name}</h2>
            <table className="w-full">
              <tbody>
                {rows.map(([label, value], j) => (
                  <tr key={`${i}-${j}`} className="border-t border-[#4A4455]">
                    <th className="text-left p-2 w-2/5 font-normal text-[#968DA1]">{label}</th>
                    <td className="p-2">{value ?? 'Not available'}</td>
                  </tr>
                ))}
              </tbody>
            </table>
          </section>
        ))}
      </div>
    </>
  );
}
