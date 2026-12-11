# TicketBay — Event Ticket Booking System

A full-stack app for browsing and booking tickets to concerts, conferences, sports and theatre events.
Users register, log in, search events, book tickets and cancel bookings; admins manage events and seats.

- **Backend:** Node.js + Express 5, SQLite through Node's built-in `node:sqlite`, JWT auth, `node:test` for tests.
- **Frontend:** React 19 single-page app, Tailwind CSS 4, built with Vite.

![Dashboard](docs/screenshots/dashboard.jpg)

## Features

| Area | What it does |
|------|--------------|
| Auth | Register and log in; passwords hashed with scrypt; HS256 JWT valid for 1 day |
| Events | Upcoming-events list, search by name, venue, category, date range and price range |
| Admin | Create, edit, delete events; add seats. Event codes are unique |
| Booking | Book 1..N tickets (never more than seats left, never for an event that has started); total price is fixed at booking time |
| My bookings | List your bookings; cancel one (yours only, once, before the event starts) and its seats return to the event |

## Project layout

```
backend/
  src/
    app.js        Express app: routes, auth guard, JSON error handler
    auth.js       register/login, requireAuth/requireAdmin middleware, admin seeding
    events.js     event CRUD, list, search, add-seats
    bookings.js   book, my bookings, cancel
    db.js         SQLite schema and transaction helper
    server.js     entry point (reads .env)
  test/           API tests (auth, events, bookings) over an in-memory SQLite DB
frontend/
  src/
    App.jsx         shell, navigation, toasts
    AuthPage.jsx    login / register
    EventsPage.jsx  dashboard, search filters, admin create/edit
    EventCard.jsx   one event: book, edit, delete, add seats
    EventForm.jsx   create/edit dialog
    BookingsPage.jsx my bookings with Cancel
    api.js          fetch wrapper and formatting helpers
docs/             screenshots and test report
```

## Running locally

Requirements: **Node.js 24 or newer** (the backend uses the built-in `node:sqlite` module, so no native database driver is needed).

### 1. Backend (http://localhost:4000)

```powershell
cd backend
npm install
copy .env.example .env   # on macOS/Linux: cp .env.example .env
```

Edit `.env`: set `JWT_SECRET` to a long random string and choose `ADMIN_EMAIL` / `ADMIN_PASSWORD`.
The admin account is created (or reset to that password) every time the server starts.

```powershell
npm start
```

The SQLite database file (`events.db` by default) is created on first start.

### 2. Frontend (http://localhost:5173)

In a second terminal:

```powershell
cd frontend
npm install
npm run dev
```

Vite proxies `/api` to the backend on port 4000, so open http://localhost:5173, register a user,
or log in with the admin account from `.env` to add events.

### Running the tests

```powershell
cd backend
npm test               # all API tests
npm run test:coverage  # with a coverage table
```

## API

All event and booking endpoints need `Authorization: Bearer <token>`. Errors come back as `{ "error": "message" }`.

| Method | Path | Who | Notes |
|--------|------|-----|-------|
| POST | `/api/auth/register` | anyone | `{ name, email, password }` → `{ token, user }` (201) |
| POST | `/api/auth/login` | anyone | `{ email, password }` → `{ token, user }` |
| GET | `/api/events` | user | upcoming events, soonest first |
| GET | `/api/events/search` | user | query: `name`, `venue` (partial, case-insensitive), `category`, `from`, `to` (ISO dates), `minPrice`, `maxPrice`; all optional, combined with AND |
| POST | `/api/events` | admin | `{ code, name, venue, category, startsAt, price, seats }` (201); 409 on duplicate code |
| PUT | `/api/events/:id` | admin | any subset of the fields above; 409 on duplicate code |
| DELETE | `/api/events/:id` | admin | 204; also deletes the event's bookings |
| POST | `/api/events/:id/add-seats` | admin | `{ seats }`, whole number ≥ 1 |
| POST | `/api/events/:id/book` | user | `{ tickets }`, whole number ≥ 1 and ≤ seats left (201) |
| GET | `/api/bookings/me` | user | your bookings, newest first, with event name, venue and date |
| POST | `/api/bookings/:id/cancel` | owner | 403 if not yours, 409 if already cancelled, 400 if the event has started |

`category` is one of `concert`, `conference`, `sports`, `theatre`. `startsAt` is stored as a UTC ISO-8601 string.

## Design decisions

- **`node:sqlite` instead of an ORM or native driver.** The schema is three small tables; plain SQL keeps it readable and `npm install` needs no compiler.
- **Admins are seeded from the environment**, never chosen by the client: a `role` sent to `/register` is ignored.
- **Seat changes and booking rows are written in one transaction**, so a failure cannot leave seats out of step with bookings.
- **The booking's `totalPrice` is stored**, rounded to cents, so later price changes do not alter past bookings.
- **Search returns past events too** (the list endpoint does not), so a date-range search can find them; their Book button is disabled.
- **Known limit:** the role is read from the token, so a demoted admin keeps admin rights until the token expires (1 day).

## Test report

77 API tests, all passing. Coverage: 99% of lines, 94% of branches. Full output: [docs/test-report.txt](docs/test-report.txt).

```
ℹ tests 77
ℹ pass 77
ℹ fail 0
ℹ file         | line % | branch % | funcs %
ℹ  app.js      | 100.00 |    50.00 |   66.67
ℹ  auth.js     | 100.00 |    97.06 |  100.00
ℹ  bookings.js | 100.00 |    96.43 |  100.00
ℹ  db.js       |  94.55 |    75.00 |  100.00
ℹ  errors.js   | 100.00 |   100.00 |  100.00
ℹ  events.js   | 100.00 |    96.15 |  100.00
ℹ all files    |  99.16 |    93.75 |   97.78
```

The frontend has no automated tests; it was checked by hand in the browser (login, booking, cancelling, duplicate-code error, sold-out card, mobile layout).

## Screenshots

| My bookings | Admin: new event |
|---|---|
| ![My bookings](docs/screenshots/my-bookings.jpg) | ![New event dialog](docs/screenshots/admin-new-event.jpg) |

## Development history (TDD)

The backend was built test-first; the commit history shows each red → green step:

```
chore: scaffold Express API with SQLite schema and test harness
test(auth): ... (red)        → feat(auth): ...
test(events): ... (red)      → feat(events): ...
test(bookings): ... (red)    → feat(bookings): ...
feat(frontend): ...
```

## My AI Usage

**Tool:** Claude Code (Anthropic), model Claude Opus 5.5, in the Claude desktop app.
Every commit it helped with carries a `Co-Authored-By: Claude Opus 5.5 <noreply@anthropic.com>` trailer.
The full chat history is in [`prompts/`](prompts/).

**How I used it:**

- I gave it the assessment PDF and asked it to build the project from scratch.
- It chose the stack (Express + `node:sqlite`, React + Tailwind via Vite) and wrote the backend test-first:
  for each area (auth, events, bookings) it wrote the tests, ran them to see them fail, committed (red),
  then wrote the implementation and committed once they passed (green).
- It wrote the React frontend, then started both servers and exercised the app in a browser:
  logging in as admin, booking and cancelling tickets, triggering the duplicate-event-code error,
  checking the sold-out card and the mobile layout. The screenshots come from that run.
- It drafted this README and generated the test report.

**Reflection:**

<!-- Write this part yourself: what you reviewed or changed, what you would have done differently,
     and how working with the AI affected your speed and your understanding of the code. -->
