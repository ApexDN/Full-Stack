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
- Event-room membership must be authorized against the user's permissions for that event.
- Clients must not be allowed to join arbitrary event rooms by supplying an event ID.
- Event-room joining will be implemented once the Event module and its authorization rules are available.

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

Dulan's cue modules emit through `backend/src/services/eventBus.js` (`cue.updated`, `notification.new`). Dewmith's Socket.IO layer subscribes to this bus and forwards payloads to rooms — no direct dependency between modules.

## Data shape notes
- `eventId` on every event-scoped record.
- Stage cue: `{ eventId, title, performerName, performerEmail, startTime, durationMin, responsible, status, reminder30SentAt, reminder10SentAt }`
- Layout JSON: `{ eventId, venueId, items:[{id,type,x,y,w,h,rotation,label,color}] }`
- Booking (Chamika): `{ eventId, performerId, performerName, performerEmail, date, startTime: "HH:mm", durationMin, fee, notes, status: Pending|Confirmed|Cancelled, cueId, confirmedAt, cancelledAt, cancelReason }`
  - Confirm → performer's day set to `booked`, a stage cue is created (`cueId` links it) and `cue.updated` + `booking.updated` are emitted.
  - Cancel (from Confirmed) → performer's day freed, linked cue set to `Cancelled`.
  - `booking.updated` payload: `{ eventId, entityId, organizerId, action: created|updated|confirmed|cancelled|deleted, data: booking, actor, timestamp }` → sent to `user:<organizerId>` and `role:platform_admin`.
