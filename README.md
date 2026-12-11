# TicketBay

TicketBay is a full-stack event-ticket booking demo for concerts, conferences, sports, and theatre. Customers can discover events, book tickets, and cancel eligible bookings. Administrators can manage events and available seats.

**Live demo:** https://ticketbay.event-booking-api.workers.dev

![TicketBay dashboard](docs/screenshots/dashboard.jpg)

## Highlights

- Sign up and sign in with scrypt-hashed passwords and one-day JWT sessions.
- Browse upcoming events or search by name, venue, category, date range, and price range.
- Book one or more tickets with live seat availability; booking and seat updates are transactional.
- Cancel a booking before its event starts and automatically return its seats to inventory.
- Preserve each booking's price at the time of purchase.
- Let admins create, edit, cancel, or delete events, and add seats without overwriting seats booked in the meantime.
- Show responsive event cards, image/video galleries, an accessible checkout dialog, and a reduced-motion experience.
- Seed 30+ upcoming demo events across India.

## Stack

| Layer | Technology |
| --- | --- |
| Frontend | React 19, Vite, Tailwind CSS 4 |
| API | Node.js, Express 5 |
| Data | SQLite via Node's built-in `node:sqlite` |
| Authentication | JSON Web Tokens and `node:crypto` scrypt |
| Tests | Node's built-in test runner |
| Deployment | Cloudflare Workers, Durable Objects, and SQLite-backed Durable Object storage |

## Project structure

```text
backend/
  src/          Express API, SQLite schema, seed data, and Cloudflare Worker adapter
  test/         API and database tests
  scripts/      Smoke test for a running local or deployed application
  .env.example  Local environment template
frontend/
  src/          React application and UI components
  test/         Frontend unit tests
docs/
  screenshots/  Product screenshots
  test-report.txt
```

## Run locally

### Requirements

- Node.js **24.2 or newer** (the backend uses the built-in `node:sqlite` module)
- npm

### 1. Start the API

```powershell
cd backend
npm install
Copy-Item .env.example .env
```

Edit `backend/.env` before starting. Use your own `JWT_SECRET` (at least 32 characters) and replace the example admin password. The server deliberately refuses public placeholder values.

```dotenv
JWT_SECRET=replace-with-a-long-random-secret
DB_PATH=events.db
PORT=4000
ADMIN_EMAIL=admin@example.com
ADMIN_PASSWORD=choose-a-strong-password
```

Then run the API:

```powershell
npm start
```

The SQLite database is created at `DB_PATH` on first start. The configured admin account is created or reset at each server start.

Optionally load demo events:

```powershell
npm run seed
```

### 2. Start the frontend

In another terminal:

```powershell
cd frontend
npm install
npm run dev
```

Open http://localhost:5173. Vite proxies `/api` requests to the local API at port 4000.

## Test

```powershell
cd backend
npm test
npm run test:coverage

cd ../frontend
npm test
```

The backend suite covers authentication, event management, bookings, schema migration, transactions, and demo seeding. The frontend suite covers date filtering, event form payloads, and category consistency with the API.

## API

All event and booking routes require `Authorization: Bearer <token>`. Errors use `{ "error": "message" }`.

| Method | Route | Access | Purpose |
| --- | --- | --- | --- |
| POST | `/api/auth/register` | Public | Create a user and return a session token |
| POST | `/api/auth/login` | Public | Sign in and return a session token |
| GET | `/api/events` | Signed in | List upcoming, scheduled events |
| GET | `/api/events/search` | Signed in | Search by `name`, `venue`, `category`, `from`, `to`, `minPrice`, or `maxPrice` |
| POST | `/api/events` | Admin | Create an event |
| PUT | `/api/events/:id` | Admin | Update an event |
| DELETE | `/api/events/:id` | Admin | Delete an event with no bookings |
| POST | `/api/events/:id/cancel` | Admin | Cancel an event and its confirmed bookings |
| POST | `/api/events/:id/add-seats` | Admin | Increase available seats |
| POST | `/api/events/:id/book` | Signed in | Create a booking |
| GET | `/api/bookings/me` | Signed in | List the current user's bookings |
| POST | `/api/bookings/:id/cancel` | Booking owner | Cancel an eligible booking |

Supported event categories are `concert`, `conference`, `sports`, and `theatre`. An event includes `code`, `name`, `venue`, `category`, `startsAt`, `price`, and `seats`; it may also include a `posterUrl` and up to ten image/video URLs in `gallery`.

## Deploy to Cloudflare

The production Worker serves the built React application and routes `/api/*` to one SQLite-backed Durable Object. On a brand-new deployment, it seeds the demo events.

```powershell
cd backend
npm install
npx wrangler login
npm run deploy

npx wrangler secret put JWT_SECRET
npx wrangler secret put ADMIN_EMAIL
npx wrangler secret put ADMIN_PASSWORD
```

For a local Worker preview, put the same values in `backend/.dev.vars` (one `NAME=value` per line), then run:

```powershell
npm run dev:cloudflare
node scripts/smoke.mjs http://127.0.0.1:8787 .dev.vars
```

The Durable Object is intentionally a single application database, which is appropriate for this demo but is not a horizontally scalable production architecture. Failed-login counters are kept in process memory and reset when the instance restarts.

## Screenshots

| Event discovery | Booking checkout |
| --- | --- |
| ![Event discovery](docs/screenshots/poster-grid.jpg) | ![Booking checkout](docs/screenshots/booking-dialog.jpg) |
| **My bookings** | **Admin event editor** |
| ![My bookings](docs/screenshots/my-bookings.jpg) | ![Admin event editor](docs/screenshots/admin-edit.jpg) |

<img src="docs/screenshots/mobile.jpg" alt="TicketBay on a mobile screen" width="300">

## Demo media

The app links to demo photos from [Pexels](https://www.pexels.com/license/) and videos from [Mixkit](https://mixkit.co/license/). Media is not stored in this repository. Featured clips are embedded from their uploaders' YouTube channels.

## License

This repository does not currently declare a license.
