import { useEffect, useState } from 'react';
import { Link } from 'react-router-dom';
import { io } from 'socket.io-client';

import * as auth from '../../auth.js';

import {
  getCalendarEvents,
  getHotels
} from '../../api/eventApi.js';

import './eventCalendar.css';

const weekdays = [
  'Mon', 'Tue', 'Wed', 'Thu', 'Fri', 'Sat', 'Sun'
];

// Convert a date to YYYY-MM-DD
function dateKey(date) {

  const year = date.getFullYear();

  const month = String(
    date.getMonth() + 1
  ).padStart(2, '0');

  const day = String(
    date.getDate()
  ).padStart(2, '0');

  return `${year}-${month}-${day}`;
}

// Add days to a date
function addDays(date, amount) {

  const result = new Date(date);

  result.setDate(result.getDate() + amount);

  return result;
}

// Get Monday of the selected week
function startOfWeek(date) {

  const offset = (date.getDay() + 6) % 7;

  return addDays(date, -offset);
}

function parseDate(value) {

  const [year, month, day] =
    value.split('-').map(Number);

  return new Date(year, month - 1, day);
}

function eventDate(event) {
  return event.date?.slice(0, 10) || '';
}

export default function EventCalendar() {

  const user = auth.getUser();
  const token = auth.getToken();

  const canView = Boolean(token) &&
    [
      'organizer',
      'platform_admin',
      'hotel_admin'
    ].includes(user?.role);

  const canEdit = [
    'organizer',
    'platform_admin'
  ].includes(user?.role);

  const [anchor, setAnchor] = useState(new Date());
  const [view, setView] = useState('month');

  const [events, setEvents] = useState([]);
  const [hotels, setHotels] = useState([]);

  const [search, setSearch] = useState('');

  const [selectedDate, setSelectedDate] =
    useState(dateKey(new Date()));

  const [selectedId, setSelectedId] =
    useState(null);

  const [loading, setLoading] = useState(false);
  const [error, setError] = useState('');
  const [refresh, setRefresh] = useState(0);

  const firstDay = view === 'month'

    ? startOfWeek(
        new Date(
          anchor.getFullYear(),
          anchor.getMonth(),
          1
        )
      )

    : startOfWeek(anchor);

  // Monthly view: six weeks
  // Weekly view: seven days
  const days = Array.from(
    { length: view === 'month' ? 42 : 7 },
    (_, index) => addDays(firstDay, index)
  );

  const from = dateKey(days[0]);
  const to = dateKey(days[days.length - 1]);

  // Retrieve real calendar data
  useEffect(() => {

    if (!canView) return;

    let active = true;

    setLoading(true);
    setError('');

    getCalendarEvents(from, to)

      .then(data => {

        if (active) {
          setEvents(
            Array.isArray(data) ? data : []
          );
        }

      })

      .catch(err => {

        if (active) {
          setEvents([]);
          setError(err.message);
        }

      })

      .finally(() => {

        if (active) setLoading(false);

      });

    return () => {
      active = false;
    };

  }, [from, to, canView, refresh]);

  // Load venue names
  useEffect(() => {

    if (!canView) return;

    getHotels()

      .then(data => {
        setHotels(Array.isArray(data) ? data : []);
      })

      .catch(() => setHotels([]));

  }, [canView]);

  // Listen for real-time event changes
  useEffect(() => {

    if (!canView || !token) return;

    const apiUrl =
      auth.API_URL ||
      import.meta.env.VITE_API_URL ||
      'http://localhost:5000/api';

    const socketUrl =
      import.meta.env.VITE_SOCKET_URL ||
      apiUrl.replace(/\/api\/?$/, '');

    const socket = io(socketUrl, {
      auth: { token }
    });

    socket.on('event.updated', () => {
      setRefresh(previous => previous + 1);
    });

    return () => {
      socket.off('event.updated');
      socket.disconnect();
    };

  }, [canView, token]);

  function getVenue(event) {

    const venueId =
      event.venueId?._id || event.venueId;

    const venue = hotels.find(
      hotel => hotel._id === venueId
    );

    return venue?.name ||
      event.venueId?.name ||
      'Venue not available';
  }

  // Filter events by search
  const filteredEvents = events.filter(event => {

    const query = search.toLowerCase().trim();

    const content = [
      event.title,
      event.category,
      getVenue(event)
    ].join(' ').toLowerCase();

    return content.includes(query);

  });

  const dailyEvents = filteredEvents.filter(
    event => eventDate(event) === selectedDate
  );

  const selectedEvent = dailyEvents.find(
    event => event._id === selectedId
  ) || dailyEvents[0];

  // Navigate between months or weeks
  function navigate(direction) {

    const next = view === 'month'

      ? new Date(
          anchor.getFullYear(),
          anchor.getMonth() + direction,
          1
        )

      : addDays(anchor, direction * 7);

    setAnchor(next);
    setSelectedDate(dateKey(next));
    setSelectedId(null);
  }

  function goToday() {

    const today = new Date();

    setAnchor(today);
    setSelectedDate(dateKey(today));
    setSelectedId(null);
  }

  function switchView(nextView) {

    setAnchor(parseDate(selectedDate));
    setView(nextView);
  }

  const heading = view === 'month'

    ? anchor.toLocaleDateString('en-US', {
        month: 'long',
        year: 'numeric'
      })

    : `${days[0].toLocaleDateString('en-US', {
        month: 'short',
        day: 'numeric'
      })} – ${days[6].toLocaleDateString('en-US', {
        month: 'short',
        day: 'numeric',
        year: 'numeric'
      })}`;

  return (

    <main className="calendar-workspace">

      <header className="ec-header">

        <div>
          <p className="ec-breadcrumb">
            Organizer / Calendar
          </p>

          <h1>Interactive Calendar</h1>
        </div>

        <div className="ec-header-actions">

          <input
            type="search"
            placeholder="Search events or venues..."
            value={search}
            onChange={e => setSearch(e.target.value)}
          />

          {canEdit && canView && (

            <Link
              to="/events/new"
              className="ec-button primary"
            >
              + Create Event
            </Link>

          )}

        </div>

      </header>

      {!canView ? (

        <div className="ec-panel">

          <p>
            Sign in with an authorized account
            to access the event calendar.
          </p>

          <Link to="/login">Log in</Link>

        </div>

      ) : (

        <div className="ec-layout">

          <section className="ec-panel">

            <div className="ec-toolbar">

              <h2>{heading}</h2>

              <div className="ec-controls">

                <button
                  onClick={() => navigate(-1)}
                  aria-label="Previous period"
                >
                  ‹
                </button>

                <button onClick={goToday}>
                  Today
                </button>

                <button
                  onClick={() => navigate(1)}
                  aria-label="Next period"
                >
                  ›
                </button>

                <button
                  className={
                    view === 'month' ? 'active' : ''
                  }
                  onClick={() => switchView('month')}
                >
                  Month
                </button>

                <button
                  className={
                    view === 'week' ? 'active' : ''
                  }
                  onClick={() => switchView('week')}
                >
                  Week
                </button>

              </div>

            </div>

            {loading && (
              <p className="ec-message">Loading events...</p>
            )}

            {error && (
              <p className="ec-error" role="alert">
                {error}
              </p>
            )}

            <div className="ec-scroll">

              <div className="ec-grid">

                {weekdays.map(day => (

                  <div
                    key={day}
                    className="ec-weekday"
                  >
                    {day}
                  </div>

                ))}

                {days.map(day => {

                  const key = dateKey(day);

                  const dayEvents = filteredEvents.filter(
                    event => eventDate(event) === key
                  );

                  const isToday =
                    key === dateKey(new Date());

                  const outsideMonth =
                    view === 'month' &&
                    day.getMonth() !== anchor.getMonth();

                  return (

                    <div
                      key={key}
                      className={[
                        'ec-day',
                        key === selectedDate
                          ? 'selected'
                          : '',
                        outsideMonth
                          ? 'outside'
                          : ''
                      ].join(' ')}
                    >

                      <button
                        className={
                          `ec-day-number ${
                            isToday ? 'today' : ''
                          }`
                        }
                        onClick={() => {
                          setSelectedDate(key);
                          setSelectedId(null);
                        }}
                      >
                        {day.getDate()}
                      </button>

                      {dayEvents.map(event => (

                        <button
                          key={event._id}
                          className={
                            `ec-event ${
                              event.hasConflict
                                ? 'conflict'
                                : event.status
                            }`
                          }
                          onClick={() => {
                            setSelectedDate(key);
                            setSelectedId(event._id);
                          }}
                        >

                          <span>{event.title || 'Untitled draft'}</span>

                          <small>
                            {event.startTime}

                            {event.hasConflict && ' ⚠'}
                          </small>

                        </button>

                      ))}

                    </div>

                  );

                })}

              </div>

            </div>

            <div className="ec-legend">

              <span>
                <i className="draft" /> Draft
              </span>

              <span>
                <i className="published" /> Published
              </span>

              <span>
                <i className="completed" /> Completed
              </span>

              <span>
                <i className="cancelled" /> Cancelled
              </span>

              <span>
                <i className="conflict" /> Conflict
              </span>

            </div>

          </section>

          {/* Selected Event Details */}

          <aside className="ec-panel ec-details">

            <p className="ec-breadcrumb">

              {parseDate(selectedDate).toLocaleDateString(
                'en-US',
                {
                  weekday: 'long',
                  month: 'long',
                  day: 'numeric',
                  year: 'numeric'
                }
              )}

            </p>

            {selectedEvent ? (

              <>

                <h2>{selectedEvent.title || 'Untitled draft'}</h2>

                <span className="ec-status">
                  {selectedEvent.status}
                </span>

                {selectedEvent.hasConflict && (

                  <p className="ec-error">
                    This event overlaps with another event
                    in your accessible calendar.
                  </p>

                )}

                <div className="ec-detail-row">
                  <small>Venue</small>
                  <strong>
                    {getVenue(selectedEvent)}
                  </strong>
                </div>

                <div className="ec-detail-row">
                  <small>Run Window</small>
                  <strong>
                    {selectedEvent.startTime || 'Not set'}
                    {' – '}
                    {selectedEvent.endTime || 'Not set'}
                  </strong>
                </div>

                <div className="ec-detail-row">
                  <small>Guest Count</small>
                  <strong>
                    {selectedEvent.guestCount ?? 'Not set'}
                  </strong>
                </div>

                <div className="ec-detail-row">
                  <small>Category</small>
                  <strong>
                    {selectedEvent.category || 'Not set'}
                  </strong>
                </div>

                {canEdit && ![
                  'cancelled',
                  'completed'
                ].includes(selectedEvent.status) && (

                  <Link
                    className="ec-button primary"
                    to={
                      `/events/${selectedEvent._id}/edit`
                    }
                  >
                    Edit Event
                  </Link>

                )}

              </>

            ) : (

              <p>No events scheduled for this day.</p>

            )}

          </aside>

        </div>

      )}

    </main>

  );
}