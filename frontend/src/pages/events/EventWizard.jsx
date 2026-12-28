import { useEffect, useState } from 'react';
import { Link, useParams } from 'react-router-dom';

import { getToken, getUser } from '../../auth.js';

import {
  createEvent,
  getEvent,
  updateEvent,
  publishEvent,
  getHotels,
  getHotelMenus
} from '../../api/eventApi.js';

import './eventWizard.css';

const steps = [
  'Basic Info',
  'Date & Venue',
  'Menu & Floor Plan',
  'Ticketing',
  'Review & Publish'
];

const initialForm = {
  title: '',
  description: '',
  category: '',
  date: '',
  startTime: '',
  endTime: '',
  venueId: '',
  hallId: '',
  menuId: '',
  guestCount: ''
};

const categories = [
  'Gala & Music',
  'Conference',
  'Workshop',
  'Expo',
  'Live Music',
  'Other'
];

export default function EventWizard() {

  const { eventId } = useParams();

  const user = getUser();

  const canEdit = Boolean(getToken()) &&
    ['organizer', 'platform_admin'].includes(user?.role);

  const [step, setStep] = useState(0);
  const [form, setForm] = useState(initialForm);
  const [draftId, setDraftId] = useState(eventId || null);

  const [hotels, setHotels] = useState([]);
  const [menus, setMenus] = useState([]);

  const [saving, setSaving] = useState(false);
  const [loading, setLoading] = useState(Boolean(eventId));

  const [error, setError] = useState('');
  const [message, setMessage] = useState('');
  const [venueError, setVenueError] = useState('');
  const [menuError, setMenuError] = useState('');

  const [eventStatus, setEventStatus] = useState('draft');

  // Load an existing event when editing
  useEffect(() => {

    if (!eventId || !canEdit) {
      setLoading(false);
      return;
    }

    setLoading(true);

    getEvent(eventId)
      .then(event => {

        setDraftId(event._id);
        setEventStatus(event.status);

        setForm({
          title: event.title || '',
          description: event.description || '',
          category: event.category || '',
          date: event.date?.slice(0, 10) || '',
          startTime: event.startTime || '',
          endTime: event.endTime || '',
          venueId: event.venueId?._id || event.venueId || '',
          hallId: event.hallId || '',
          menuId: event.menuId || '',
          guestCount: event.guestCount ?? ''
        });

      })
      .catch(err => setError(err.message))
      .finally(() => setLoading(false));

  }, [eventId, canEdit]);

  // Retrieve venues from the Hotel module
  useEffect(() => {

    if (!canEdit) return;

    getHotels()
      .then(data => setHotels(
        Array.isArray(data) ? data : []
      ))
      .catch(err => setVenueError(err.message));

  }, [canEdit]);

  // Retrieve menus for the selected venue
  useEffect(() => {

    setMenus([]);
    setMenuError('');

    if (!form.venueId || !canEdit) return;

    let active = true;

    getHotelMenus(form.venueId)
      .then(data => {
        if (active) {
          setMenus(Array.isArray(data) ? data : []);
        }
      })
      .catch(err => {
        if (active) setMenuError(err.message);
      });

    return () => {
      active = false;
    };

  }, [form.venueId, canEdit]);

  const selectedHotel = hotels.find(
    hotel => hotel._id === form.venueId
  );

  const selectedHall = selectedHotel?.halls?.find(
    hall => hall._id === form.hallId
  );

  const selectedMenu = menus.find(
    menu => menu._id === form.menuId
  );

  // Update a form field
  function updateField(field, value) {

    setError('');
    setMessage('');

    setForm(previous => {

      if (field === 'venueId') {
        return {
          ...previous,
          venueId: value,
          hallId: '',
          menuId: ''
        };
      }

      return {
        ...previous,
        [field]: value
      };

    });
  }

  // Validate the current step
  function validateStep(currentStep) {

    if (currentStep === 0) {

      if (
        !form.title.trim() ||
        !form.category ||
        !form.description.trim()
      ) {
        throw new Error(
          'Please complete all Basic Info fields.'
        );
      }
    }

    if (currentStep === 1) {

      if (
        !form.date ||
        !form.startTime ||
        !form.endTime ||
        !form.venueId ||
        !form.guestCount
      ) {
        throw new Error(
          'Please complete the date, venue and guest information.'
        );
      }

      if (form.endTime <= form.startTime) {
        throw new Error(
          'End time must be after start time.'
        );
      }

      const guests = Number(form.guestCount);

      if (
        !Number.isSafeInteger(guests) ||
        guests < 1
      ) {
        throw new Error(
          'Guest count must be a positive whole number.'
        );
      }

      if (
        selectedHall?.capacity &&
        guests > selectedHall.capacity
      ) {
        throw new Error(
          'Guest count exceeds the selected hall capacity.'
        );
      }
    }
  }

  // Convert form values into backend format
  function buildPayload() {

    return {
      ...form,
      date: form.date || null,
      venueId: form.venueId || null,
      hallId: form.hallId || null,
      menuId: form.menuId || null,

      guestCount: form.guestCount === ''
        ? null
        : Number(form.guestCount)
    };
  }

  // Save a draft or update an existing event
  async function persistEvent() {

    const payload = buildPayload();

    const event = draftId
      ? await updateEvent(draftId, payload)
      : await createEvent(payload);

    setDraftId(event._id);

    return event._id;
  }

  async function saveDraft() {

    if (!canEdit || saving) return;

    setSaving(true);
    setError('');
    setMessage('');

    try {

      await persistEvent();

      setMessage('Event saved successfully.');

    } catch (err) {

      setError(err.message);

    } finally {

      setSaving(false);
    }
  }

  // Yenara — Open the Floor Planner
async function handleOpenDesigner() {
  if (!canEdit || saving) return;

  setSaving(true);
  setError('');
  setMessage('');

  let designerTab;

  try {
    validateStep(0);
    validateStep(1);

    designerTab = window.open('about:blank', '_blank');

    if (!designerTab) {
      throw new Error('Please allow pop-ups to open the Floor Planner.');
    }

    designerTab.opener = null;

    const id = await persistEvent();

    designerTab.location.href = `/events/${id}/floor-plan`;

    setMessage('Event saved. Floor Planner opened in a new tab.');

  } catch (err) {
    if (designerTab && !designerTab.closed) {
      designerTab.close();
    }

    setError(err.message);

  } finally {
    setSaving(false);
  }
}
  // Save information before moving forward
  async function nextStep() {

    if (!canEdit || saving) return;

    setSaving(true);
    setError('');
    setMessage('');

    try {

      validateStep(step);

      await persistEvent();

      setStep(current => Math.min(current + 1, 4));

    } catch (err) {

      setError(err.message);

    } finally {

      setSaving(false);
    }
  }

  async function handlePublish() {

    if (!canEdit || saving) return;

    setSaving(true);
    setError('');
    setMessage('');

    try {

      validateStep(0);
      validateStep(1);

      const id = await persistEvent();

      await publishEvent(id);

      setEventStatus('published');

      setMessage('Your event has been published successfully!');

    } catch (err) {

      const details = Array.isArray(err.details)
        ? err.details.join(', ')
        : '';

      setError(
        details
          ? `${err.message}: ${details}`
          : err.message
      );

    } finally {

      setSaving(false);
    }
  }

  if (loading) {
    return <p className="page">Loading event...</p>;
  }

  return (

    <main className="event-workspace">

      <header className="ew-header">

        <div>
          <p className="ew-breadcrumb">
            Organizer / Event Wizard
          </p>

          <h1>
            {eventId ? 'Edit Event' : 'New Event Setup'}
          </h1>
        </div>

        <button
          type="button"
          className="ew-button secondary"
          onClick={saveDraft}
          disabled={!canEdit || saving}
        >
          {saving
            ? 'Saving...'
            : eventStatus === 'published'
              ? 'Save Changes'
              : 'Save Draft'}
        </button>

      </header>

      {!canEdit && (
        <div className="ew-notice">
          Sign in as an organizer or platform administrator
          to save and publish events.{' '}
          <Link to="/login">Log in</Link>
        </div>
      )}

      <nav
        className="ew-stepper"
        aria-label="Event creation steps"
      >

        {steps.map((name, index) => (

          <button
            key={name}
            type="button"
            disabled={saving || index > step}
            onClick={() => setStep(index)}
            className={
              `ew-step ${index === step ? 'active' : ''}`
            }
            aria-current={
              index === step ? 'step' : undefined
            }
          >

            <span className="ew-step-number">
              {index < step ? '✓' : index + 1}
            </span>

            <span>{name}</span>

          </button>

        ))}

      </nav>

      {error && (
        <div className="ew-error" role="alert">
          {error}
        </div>
      )}

      {message && (
        <div className="ew-success" role="status">
          {message}
        </div>
      )}

      <section className="ew-panel">

        {/* STEP 1 — BASIC INFO */}

        {step === 0 && (

          <div className="ew-fields">

            <h2>Step 1: Basic Info</h2>

            <div className="ew-grid two">

              <label>
                Event Title
                <input
                  type="text"
                  value={form.title}
                  maxLength={150}
                  placeholder="Enter event title"
                  onChange={e =>
                    updateField('title', e.target.value)
                  }
                />
              </label>

              <label>
                Category

                <select
                  value={form.category}
                  onChange={e =>
                    updateField('category', e.target.value)
                  }
                >

                  <option value="">Select category</option>

                  {categories.map(category => (
                    <option
                      key={category}
                      value={category}
                    >
                      {category}
                    </option>
                  ))}

                </select>

              </label>

            </div>

            <label>
              Public Description

              <textarea
                rows={5}
                maxLength={5000}
                placeholder="Describe your event..."
                value={form.description}
                onChange={e =>
                  updateField(
                    'description',
                    e.target.value
                  )
                }
              />

            </label>

          </div>

        )}

        {/* STEP 2 — DATE & VENUE */}

        {step === 1 && (

          <div className="ew-fields">

            <h2>Step 2: Date & Venue</h2>

            <div className="ew-grid three">

              <label>
                Event Date

                <input
                  type="date"
                  value={form.date}
                  onChange={e =>
                    updateField('date', e.target.value)
                  }
                />

              </label>

              <label>
                Start Time

                <input
                  type="time"
                  value={form.startTime}
                  onChange={e =>
                    updateField('startTime', e.target.value)
                  }
                />

              </label>

              <label>
                End Time

                <input
                  type="time"
                  value={form.endTime}
                  onChange={e =>
                    updateField('endTime', e.target.value)
                  }
                />

              </label>

            </div>

            <label>
              Guest Count

              <input
                type="number"
                min="1"
                step="1"
                value={form.guestCount}
                onChange={e =>
                  updateField('guestCount', e.target.value)
                }
              />

            </label>

            <h3>Select a Venue</h3>

            {venueError && (
              <p className="ew-error">{venueError}</p>
            )}

            {!venueError && hotels.length === 0 && (
              <p>No venues are currently available.</p>
            )}

            <div className="ew-grid two">

              {hotels.map(hotel => (

                <button
                  key={hotel._id}
                  type="button"
                  className={
                    `ew-option ${
                      form.venueId === hotel._id
                        ? 'selected'
                        : ''
                    }`
                  }
                  onClick={() =>
                    updateField('venueId', hotel._id)
                  }
                  aria-pressed={form.venueId === hotel._id}
                >

                  <strong>{hotel.name}</strong>

                  <span>{hotel.location}</span>

                </button>

              ))}

            </div>

            {selectedHotel?.halls?.length > 0 && (

              <label>
                Select Hall

                <select
                  value={form.hallId}
                  onChange={e =>
                    updateField('hallId', e.target.value)
                  }
                >

                  <option value="">Choose a hall</option>

                  {selectedHotel.halls.map(hall => (

                    <option key={hall._id} value={hall._id}>
                      {hall.name} — {hall.capacity} guests
                    </option>

                  ))}

                </select>

              </label>

            )}

          </div>

        )}

        {/* STEP 3 — MENU & FLOOR PLAN */}

        {step === 2 && (

          <div className="ew-fields">

            <h2>Step 3: Menu & Floor Plan</h2>

            <h3>Select a Menu Package</h3>

            {menuError && (
              <p className="ew-error">{menuError}</p>
            )}

            <div className="ew-grid two">

              <button
                type="button"
                className={
                  `ew-option ${
                    !form.menuId ? 'selected' : ''
                  }`
                }
                onClick={() => updateField('menuId', '')}
              >
                <strong>No catering</strong>
              </button>

              {menus.map(menu => (

                <button
                  type="button"
                  key={menu._id}
                  className={
                    `ew-option ${
                      form.menuId === menu._id
                        ? 'selected'
                        : ''
                    }`
                  }
                  onClick={() =>
                    updateField('menuId', menu._id)
                  }
                >

                  <strong>{menu.name}</strong>

                  <span>
                    {menu.pricePerPerson} per guest
                  </span>

                  <span>{menu.description}</span>

                </button>

              ))}

            </div>

            <div className="ew-info">

              <h3>2D Floor Plan</h3>

              <p>
                Your selected venue, hall and guest count
                will be used by the floor plan module.
              </p>

             <button
                 type="button"
                 className="ew-button primary"
                 onClick={handleOpenDesigner}
                 disabled={!canEdit || saving}
>
                 {saving ? 'Saving...' : 'Open Floor Plan Designer'}
            </button>

            </div>

          </div>

        )}

        {/* STEP 4 — TICKETING */}

        {step === 3 && (

          <div className="ew-fields">

            <h2>Step 4: Ticketing</h2>

            <div className="ew-info">

              <h3>Ticket Tiers & Promo Codes</h3>

              <p>
                Guest capacity: {form.guestCount || 'Not set'}
              </p>

              <p>
                Ticket tier configuration will connect to
                the ticketing module.
              </p>

              <p>
                Ticketing integration is pending.
              </p>

            </div>

          </div>

        )}

        {/* STEP 5 — REVIEW & PUBLISH */}

        {step === 4 && (

          <div className="ew-fields">

            <h2>Step 5: Review & Publish</h2>

            <div className="ew-grid two">

              <div className="ew-info">
                <h3>Event</h3>
                <strong>{form.title}</strong>
                <p>{form.category}</p>
              </div>

              <div className="ew-info">
                <h3>Venue & Date</h3>
                <strong>{selectedHotel?.name}</strong>
                <p>{selectedHall?.name}</p>
                <p>{form.date}</p>
                <p>
                  {form.startTime} – {form.endTime}
                </p>
              </div>

              <div className="ew-info">
                <h3>Menu & Capacity</h3>
                <p>{selectedMenu?.name || 'No catering'}</p>
                <strong>{form.guestCount} guests</strong>
              </div>

              <div className="ew-info">
                <h3>Event Status</h3>
                <strong>{eventStatus}</strong>
              </div>

            </div>

            <div className="ew-description">
              <h3>Public Description</h3>
              <p>{form.description}</p>
            </div>

          </div>

        )}

        {/* WIZARD NAVIGATION */}

        <footer className="ew-actions">

          {step > 0 ? (

            <button
              type="button"
              className="ew-button secondary"
              disabled={saving}
              onClick={() => setStep(current => current - 1)}
            >
              Back
            </button>

          ) : <div />}

          {step < 4 ? (

            <button
              type="button"
              className="ew-button primary"
              onClick={nextStep}
              disabled={!canEdit || saving}
            >
              {saving
                ? 'Saving...'
                : `Next: ${steps[step + 1]}`}
            </button>

          ) : (

            <button
              type="button"
              className="ew-button primary"
              onClick={
                eventStatus === 'published'
                  ? saveDraft
                  : handlePublish
              }
              disabled={!canEdit || saving}
            >
              {saving
                ? 'Saving...'
                : eventStatus === 'published'
                  ? 'Save Changes'
                  : 'Publish Event'}
            </button>

          )}

        </footer>

      </section>

    </main>

  );
}