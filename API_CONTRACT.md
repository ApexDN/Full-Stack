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
| Chamika (Performer) | `CRUD /api/performers`, `PUT /api/performers/:id/availability`, `GET /api/events/:id/performer-suggestions?date=&time=&budget=&type=` |
| Udara (Orders/Tickets) | `CRUD /api/events/:eventId/ticket-tiers`, `POST /api/orders/checkout`, `GET /api/my-tickets`, `POST /api/checkin/verify`, `GET /api/events/:eventId/ticket-summary` (`{ sold, remaining, revenue, checkIns }`) |
| Amasha (Booking/Notify) | `CRUD /api/events/:id/bookings`, `PATCH /api/bookings/:id/confirm`, `PATCH /api/bookings/:id/cancel`, `GET /api/notifications` |
| Dulan (Cue/Task/Req/Note) | `CRUD /api/events/:eventId/cues`, `POST /api/events/:eventId/cues/:id/status`, `GET /api/events/:eventId/cues/logs`, `CRUD /api/events/:eventId/requirements`, `CRUD /api/events/:eventId/tasks`, `GET /api/events/:eventId/templates`, `POST /api/events/:eventId/templates/:id/apply`, `GET/PUT /api/events/:eventId/notepad` |

## Socket.IO events (Dewmith defines server; everyone emits)
`ticket.updated` · `cue.updated` · `layout.sent` · `booking.updated` · `task.updated` · `notification.new`

Rooms: `event:<eventId>` · `role:<role>` · `user:<userId>`

Dulan's cue modules emit through `backend/src/services/eventBus.js` (`cue.updated`, `notification.new`). Dewmith's Socket.IO layer subscribes to this bus and forwards payloads to rooms — no direct dependency between modules.

## Data shape notes
- `eventId` on every event-scoped record.
- Stage cue: `{ eventId, title, performerName, performerEmail, startTime, durationMin, responsible, status, reminder30SentAt, reminder10SentAt }`
- Layout JSON: `{ eventId, venueId, items:[{id,type,x,y,w,h,rotation,label,color}] }`
