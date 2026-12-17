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
- `POST /api/auth/register` → `{ name, email, password, role?, phone?, hotelId? }` → `{ token, user }`
- `POST /api/auth/login` → `{ email, password }` → `{ token, user }`
- `GET  /api/auth/me` → protected → current user

## Modules (assign to owners)
| Owner | Base routes |
|---|---|
| Yenara (Event) | `CRUD /api/events`, `PATCH /api/events/:id/publish`, `GET /api/events/calendar?from=&to=` |
| Sandeka (Hotel/Menu) | `CRUD /api/hotels`, `CRUD /api/hotels/:id/menus`, `GET /api/hotel/dashboard`, `GET /api/events/:id/report` |
| Dewmith (Layout/Expense) | `CRUD /api/events/:id/layout`, `POST /api/events/:id/layout/send`, `CRUD /api/events/:id/expenses`, `GET /api/events/:id/budget-summary` |
| Chamika (Performer) | `CRUD /api/performers`, `PUT /api/performers/:id/availability`, `GET /api/events/:id/performer-suggestions?date=&time=&budget=&type=` |
| Udara (Orders/Tickets) | `CRUD /api/events/:id/ticket-tiers`, `POST /api/orders/checkout`, `GET /api/my-tickets`, `POST /api/checkin/verify` |
| Amasha (Booking/Notify) | `CRUD /api/events/:id/bookings`, `PATCH /api/bookings/:id/confirm`, `PATCH /api/bookings/:id/cancel`, `GET /api/notifications` |
| Dulan (Cue/Task/Req) | `CRUD /api/events/:id/cues`, `POST /api/cues/:id/status`, `GET /api/events/:id/cue-logs`, `CRUD /api/events/:id/tasks`, `CRUD /api/events/:id/requirements`, `CRUD /api/events/:id/notepads` |

## Socket.IO events (Dewmith defines server; everyone emits)
`ticket.updated` · `cue.updated` · `layout.sent` · `booking.updated` · `task.updated` · `notification.new`

Rooms: `event:<eventId>` · `role:<role>` · `user:<userId>`

## Data shape notes
- `eventId` on every event-scoped record.
- Stage cue: `{ eventId, title, performerName, performerEmail, startTime, durationMin, responsible, status, reminder30SentAt, reminder10SentAt }`
- Layout JSON: `{ eventId, venueId, items:[{id,type,x,y,w,h,rotation,label,color}] }`
