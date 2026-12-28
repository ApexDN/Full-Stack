# EventFlow EMS — API Contract (v1)

Base URL: `/api`  ·  Auth: `Authorization: Bearer <JWT>`

## Response format
```json
{ "success": true, "message": "OK", "data": {} }
{ "success": false, "message": "Error", "errors": null }
```

## Roles
`platform_admin` · `organizer` · `hotel_admin` · `attendee`

## Auth (Dulan)
- `POST /api/auth/register` → `{ name, email, password, phone? }` → `{ token, user }` (public self-register always creates `attendee`; elevated roles are created only by platform admin/seed)
- `POST /api/auth/login` → `{ email, password }` → `{ token, user }`
- `GET  /api/auth/me` → protected → current user

## Modules (assign to owners)
| Owner | Base routes |
|---|---|
| Yenara (Event) | `CRUD /api/events`, `PATCH /api/events/:id/publish`, `GET /api/events/calendar?from=&to=` |
| Sandeka (Hotel/Menu) | `CRUD /api/hotels`, `CRUD /api/hotels/:id/menus`, `GET /api/hotel/dashboard`, `GET /api/events/:id/report` |
| Dewmith (Layout/Expense) | `CRUD /api/events/:id/layout`, `POST /api/events/:id/layout/send`, `CRUD /api/events/:id/expenses`, `GET /api/events/:id/budget-summary` |
| Chamika (Performer/Booking) | `CRUD /api/performers`, `PUT /api/performers/:id/availability`, `GET /api/events/:id/performer-suggestions?date=&time=&budget=&type=&guests=`, `CRUD /api/events/:eventId/bookings`, `PATCH /api/events/:eventId/bookings/:id/confirm`, `PATCH /api/events/:eventId/bookings/:id/cancel` |
| Udara (Orders/Tickets) | `CRUD /api/events/:eventId/ticket-tiers`, `POST /api/orders/checkout`, `GET /api/my-tickets`, `POST /api/checkin/verify`, `GET /api/events/:eventId/ticket-summary` (`{ sold, remaining, revenue, checkIns }`) |
| Amasha (Notify) | `GET /api/notifications` |
| Dulan (Cue/Task/Req/Note) | `CRUD /api/events/:eventId/cues`, `POST /api/events/:eventId/cues/:id/status`, `GET /api/events/:eventId/cues/logs`, `CRUD /api/events/:eventId/requirements`, `CRUD /api/events/:eventId/tasks`, `GET /api/events/:eventId/templates`, `POST /api/events/:eventId/templates/:id/apply`, `GET/PUT /api/events/:eventId/notepad` |

## Socket.IO Events (Dewmith — Server Foundation)

### Connection and authentication

- Socket.IO is attached to the Express HTTP server.
- All socket connections require authentication using the existing JWT.
- Clients should provide the token through the Socket.IO handshake:

```javascript
const socket = io(API_URL, {
  auth: {
    token: jwtToken,
  },
});
```

- The server validates the token and retrieves the active user.
- Unauthenticated, invalid, expired, nonexistent-user, and inactive-user connections are rejected.
- The server assigns user and role rooms automatically. Clients must not control their own user ID or role.

### Rooms

| Room              | Purpose                                               |
| ----------------- | ----------------------------------------------------- |
| `user:<userId>`   | Deliver updates and notifications to a specific user. |
| `role:<role>`     | Deliver updates to users with a particular role.      |
| `event:<eventId>` | Deliver updates related to a specific event.          |

**Room access rules:**

- `user:<userId>` and `role:<role>` are assigned by the server after authentication.
- Event-room membership is authorized by the server before joining `event:<eventId>`.
- Clients must not be allowed to join arbitrary rooms or arbitrary event IDs; only `{ eventId }` is accepted, never a raw room name, user ID, or role.

### Joining and leaving event rooms

After connecting, a client requests membership in an event room using the event ID. The server validates the ObjectId, loads the Event from MongoDB, and applies the same access filter used by `GET /api/events/:id`:

| Role            | Allowed event rooms                                                                 |
| --------------- | ----------------------------------------------------------------------------------- |
| `platform_admin` | Any existing event                                                                  |
| `organizer`      | Events where `organizerId` is the authenticated user                                  |
| `hotel_admin`    | Published events for the user's `hotelId` with `moderationStatus` not rejected/suspended |
| `attendee`       | None                                                                                 |

```javascript
// Optional acknowledgement callback receives { ok, eventId } or { ok: false, error }.
socket.emit('room:join', { eventId }, (result) => {
  if (!result.ok) console.warn(result.error);
});

socket.emit('room:leave', { eventId }, (result) => {
  // Removes only this socket's event room; user/role rooms remain.
});
```

- Invalid, nonexistent, or inaccessible event IDs are rejected with `{ ok: false, error }`.
- `room:leave` only removes rooms that the socket joined through `room:join`.
- Event-scoped payloads (such as `cue.updated`) are emitted only to authorized `event:<eventId>` room members.
- `notification.new` is emitted only to a known `user:<userId>` or an intended `role:<role>` room; untargeted notifications are not broadcast.

### Event naming and payload convention

All domain events are emitted by the backend after the corresponding operation has been successfully completed.

Clients listen for these events to update their interfaces in real time. REST API endpoints remain responsible for creating, updating, and deleting records. Socket.IO is used to communicate the resulting changes.

The payload below is **illustrative only**. The relevant module owners must finalize the actual event-specific `data` fields when their modules are implemented.

```json
{
  "eventId": "event_id",
  "entityId": "record_id",
  "action": "updated",
  "data": {},
  "actor": {
    "userId": "user_id",
    "role": "organizer"
  },
  "timestamp": "2026-12-18T12:00:00.000Z"
}
```

- `eventId`: Related event ID. Optional for notifications that are not event-specific.
- `entityId`: ID of the affected record, where applicable.
- `action`: Operation that occurred, such as `created`, `updated`, `deleted`, `sent`, or `status_changed`.
- `data`: Relevant updated record data or a suitable subset of it.
- `actor`: User responsible for the operation, where applicable.
- `timestamp`: Server-generated ISO 8601 timestamp.

### Agreed event catalogue

| Event              | Purpose                                                   | Suggested recipients                                                               |
| ------------------ | --------------------------------------------------------- | ---------------------------------------------------------------------------------- |
| `ticket.updated`   | Ticket creation, update, cancellation, or status changes. | Relevant event room; affected user room when applicable.                           |
| `cue.updated`      | Stage cue creation, update, deletion, or status changes.  | Relevant event room.                                                               |
| `layout.sent`      | Venue layout has been sent to the hotel.                  | Relevant event room and authorized hotel recipient(s).                             |
| `booking.updated`  | Booking creation, confirmation, cancellation, or update.  | Relevant event room and affected user room when applicable.                        |
| `task.updated`     | Event task creation, update, completion, or deletion.     | Relevant event room.                                                               |
| `expense.updated`  | Event expense creation, update, or deletion.              | Relevant event room.                                                               |
| `event.updated`    | Event details or event status have changed.               | Relevant event room and authorized users.                                          |
| `notification.new` | A new notification is available for a user.               | Target user's room; role room only when a notification is intentionally role-wide. |

### Emission and listening responsibilities

- Each module owner is responsible for triggering the appropriate server-side event after a successful operation in their module.
- Dewmith maintains the shared Socket.IO server initialization, authentication, room handling, and agreed event contract.
- Frontend developers listen for relevant events and update the interface.
- Domain events should be emitted by the backend, not directly by frontend clients.
- Do not broadcast sensitive information to users who are not authorized to access the affected resource.

### Example: Server-side emission

The following is an illustrative example only. Module owners should adapt the emitted `data` to their actual model/API response and avoid including sensitive information.

```javascript
io.to(`event:${eventId}`).emit("cue.updated", {
  eventId,
  entityId: cue._id.toString(),
  action: "updated",
  data: cue,
  actor: {
    userId: user.id,
    role: user.role,
  },
  timestamp: new Date().toISOString(),
});
```

### Example: Client-side listening

```javascript
socket.on("cue.updated", (payload) => {
  // Update the relevant cue in the interface.
});
```

### Important implementation notes

- Socket.IO events supplement REST API responses; they do not replace REST endpoints.
- Use the agreed event names consistently across backend and frontend.
- The server must verify authorization before broadcasting event-specific or user-specific information.
- Avoid sending passwords, JWTs, or other sensitive information in event payloads.
- The exact `data` fields are illustrative here and must be finalized by the corresponding module owners to reflect their actual model and API response.
- Payloads must not expose sensitive information such as passwords, JWTs, credentials, or private data for users who are not authorized to receive it.

Dulan's cue modules emit through `backend/src/services/eventBus.js` (`cue.updated`, `notification.new`), Yenara's Event module emits `event.updated`, and Dewmith's Layout module emits `layout.sent` on successful send. Dewmith's Socket.IO layer subscribes to this bus and forwards payloads to authorized rooms — no direct dependency between modules. Event-scoped payloads go to `event:<eventId>` (members authorized via `room:join`); `event.updated` also reaches the event owner and `role:platform_admin`; `layout.sent` also reaches `hotel_admin` users assigned to the target `venueId`; `notification.new` goes only to a known `user:<userId>` or intended `role:<role>` room.

## Layout API (Dewmith)

All layout routes are scoped under `/api/events/:eventId/layout` and verify the authenticated user's access to the Event using the same rules as `GET /api/events/:id` before touching layout records.

| Method | Path                                | Roles                                             | Description                                  |
| ------ | ----------------------------------- | ------------------------------------------------- | -------------------------------------------- |
| `GET`  | `/api/events/:eventId/layout`       | `organizer`, `platform_admin`, `hotel_admin`      | List layouts for the event.                  |
| `GET`  | `/api/events/:eventId/layout/current` | `organizer`, `platform_admin`, `hotel_admin`    | Get the latest event layout (or `data: null`). |
| `GET`  | `/api/events/:eventId/layout/:id`   | `organizer`, `platform_admin`, `hotel_admin`      | Get one layout.                              |
| `POST` | `/api/events/:eventId/layout`       | `organizer`, `platform_admin`                     | Create a draft layout.                       |
| `PUT`  | `/api/events/:eventId/layout/:id`   | `organizer`, `platform_admin`                     | Update a draft layout (sent layouts: `409`). |
| `DELETE` | `/api/events/:eventId/layout/:id` | `organizer`, `platform_admin`                     | Delete a draft layout (sent layouts: `409`). |
| `POST` | `/api/events/:eventId/layout/send`  | `organizer`, `platform_admin`                     | Mark the layout sent and emit `layout.sent`. |
| `POST` | `/api/events/:eventId/layout/email` | `organizer`, `platform_admin`                     | Email an own-place floor plan as JSON.        |

- Layout body accepts `venueId`, `hallId`, `name`, `canvasWidth`, `canvasHeight`, `widthMeters`, `heightMeters`, `walls`, and `items`; `eventId`, `status`, `sentAt`, and `sentBy` are server-controlled.
- `venueId` must match the event's venue (or reference an existing hotel when the event has no venue). Home/outdoor events store `venueId: null` and `hallId: null`.
- `hallId` must be a hall of the event's hotel and match `event.hallId` when set; organizers select and save the hall before saving the event layout.
- `canvasWidth` / `canvasHeight` default to `1200` / `800` and must be positive numbers.
- Each item is `{ id, type, x, y, w, h, rotation, label, color }` with numeric geometry and a maximum of 500 items.
- Own-place event layouts store editable wall segments `{ id, x1, y1, x2, y2, lengthMeters }`; wall coordinates and hall dimensions are metres, and wall plans are limited to 300 segments.
- Hotel event walls are owned by the hotel and are not writable through the event layout API.
- Sending to a hotel requires an assigned hall with a saved hotel wall plan and at least one event item; after sending, create a new layout revision instead of editing the sent one.
- Emailing an own-place layout requires a valid recipient email and at least three saved wall segments. The saved plan is attached as JSON.

### Hotel Hall Base Layout (hotel-owned)

One wall plan per `(hotelId, hallId)`, stored in the `HallLayout` collection. A hotel wall plan contains only measured wall segments, not event furniture.

| Method | Path                                                        | Roles                                      | Description                                   |
| ------ | ----------------------------------------------------------- | ------------------------------------------ | --------------------------------------------- |
| `GET`  | `/api/hotels/:hotelId/halls/:hallId/layout`                 | assigned `hotel_admin`, `platform_admin`, `organizer`* | Retrieve the hall's saved base layout. |
| `PUT`  | `/api/hotels/:hotelId/halls/:hallId/layout`                 | assigned `hotel_admin` only                 | Create or update the hall's base layout.      |
| `GET`  | `/api/hotels/:hotelId/hall-availability?eventId=:eventId`   | event `organizer`, `platform_admin`          | Return safe hall availability for the event date and guest count. |

- `*` Organizers may only read the base layout for a hall used by one of their own events. Hotel-layout GET also accepts an `eventId` query parameter so the event organizer can read any hall belonging to the event's hotel.
- The availability response returns hall identity, capacity, dimensions, status, and an `available` boolean/reason. It does not expose booking contact details.
- Body accepts only `widthMeters`, `heightMeters`, and `walls`. Each wall is `{ id, x1, y1, x2, y2, lengthMeters }`; coordinates/lengths are in metres and the saved outline must contain at least three segments. `updatedBy` is server-controlled.
- Only the `hotel_admin` assigned to `hotelId` can create or modify this base map; `organizer`, `attendee`, `platform_admin`, and other hotel admins get `403`.

## Data shape notes
- `eventId` on every event-scoped record.
- Stage cue: `{ eventId, title, performerName, performerEmail, startTime, durationMin, responsible, status, reminder30SentAt, reminder10SentAt }`
- Hall base layout JSON: `{ hotelId, hallId, widthMeters, heightMeters, walls:[{id,x1,y1,x2,y2,lengthMeters}], updatedBy }`
- Event layout JSON: `{ eventId, venueId, hallId, name, widthMeters, heightMeters, walls:[{id,x1,y1,x2,y2,lengthMeters}], canvasWidth, canvasHeight, items:[{id,type,x,y,w,h,rotation,label,color}] }`
- Booking (Chamika): `{ eventId, performerId, performerName, performerEmail, date, startTime: "HH:mm", durationMin, fee, notes, status: Pending|Confirmed|Cancelled, cueId, confirmedAt, cancelledAt, cancelReason }`
  - Confirm → performer's day set to `booked`, a stage cue is created (`cueId` links it) and `cue.updated` + `booking.updated` are emitted.
  - Cancel (from Confirmed) → performer's day freed, linked cue set to `Cancelled`.
  - `booking.updated` payload: `{ eventId, entityId, organizerId, action: created|updated|confirmed|cancelled|deleted, data: booking, actor, timestamp }` → sent to `user:<organizerId>`, `role:platform_admin` and the authorized `event:<eventId>` room.
