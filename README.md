# TicketBay — Event Ticket Booking System

A full-stack app for browsing and booking tickets to concerts, conferences, sports and theatre events.
Users register, log in, search events, book tickets and cancel bookings; admins manage events and seats.

**Live demo:** https://ticketbay.event-booking-api.workers.dev (on Cloudflare's free plan; register any account to browse and book).

- **Backend:** Node.js + Express 5, SQLite through Node's built-in `node:sqlite`, JWT auth, `node:test` for tests.
- **Frontend:** React 19 single-page app, Tailwind CSS 4, built with Vite.

![Dashboard](docs/screenshots/dashboard.jpg)

## Features

| Area | What it does |
|------|--------------|
| Auth | Register and log in; passwords hashed with scrypt; HS256 JWT valid for 1 day |
| Discovery | Poster grid of upcoming events, a "Happening soon" carousel, one-tap category and date chips, and search by name, venue, category, date range and price range |
| Admin | Create, edit, cancel and delete events; add seats. Event codes are unique |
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
    worker.js     Cloudflare entry point (see "Deploying to Cloudflare")
  wrangler.jsonc  Cloudflare deployment settings
  scripts/smoke.mjs  checks the main flows against a running copy, local or deployed
  test/           API tests (auth, events, bookings) over an in-memory SQLite DB
frontend/
  src/
    App.jsx         shell, navigation, toasts
    AuthPage.jsx    login / register
    EventsPage.jsx  discovery page: carousel, filter chips, poster grid
    Carousel.jsx    swipeable "Happening soon" row (CSS scroll-snap)
    EventCard.jsx   poster card: showtime, price, Book; admin edit/delete
    Poster.jsx      poster image, or a flat category-coloured fallback
    BookingDialog.jsx checkout: ticket stepper, total, confirm
    EventForm.jsx   admin create/edit dialog, with Add seats
    BookingsPage.jsx my bookings as tickets, with Cancel
    api.js          fetch wrapper and formatting helpers
docs/             screenshots and test report
```

## Running locally

Requirements: **Node.js 24.2 or newer** (the backend uses the built-in `node:sqlite` module, so no native database driver is needed).

### 1. Backend (http://localhost:4000)

```powershell
cd backend
npm install
copy .env.example .env   # on macOS/Linux: cp .env.example .env
```

Edit `.env`: set `JWT_SECRET` to a long random string (at least 32 characters) and choose `ADMIN_EMAIL` / `ADMIN_PASSWORD`. The server refuses to start while either still has its `.env.example` value, because those values are public and would let anyone sign an admin token.
The admin account is created (or reset to that password) every time the server starts.

```powershell
npm start
```

The SQLite database file (`events.db` by default) is created on first start.

Optional demo data: `npm run seed` adds 39 upcoming events in 22 cities across India (concerts, theatre, sports and conferences), each with photos and videos. Dates are counted from the day you seed, so the events are upcoming then and pass over the following weeks. Running it again skips events whose code already exists, so to refresh the dates, point `DB_PATH` in `.env` at a new file (for example `demo.db`) and seed again; the server then uses that file.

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
cd ../frontend
npm test               # frontend tests (date ranges, admin form save data, categories match the API)
```

## Deploying to Cloudflare (free plan)

One Cloudflare Worker serves the built frontend and the API. The API runs in a single SQLite-backed Durable Object: one always-on instance with its own SQLite database, which the free plan includes. Its SQL is synchronous like `node:sqlite`, so the same Express app and transactions run unchanged; `backend/src/worker.js` only adapts the database calls. A new deployment starts with the demo events.

You need a free Cloudflare account. From `backend`:

```powershell
npx wrangler login     # opens the browser to sign in to Cloudflare
npm run deploy         # builds the frontend, uploads everything, prints the site address
npx wrangler secret put JWT_SECRET       # paste a long random string (32+ characters)
npx wrangler secret put ADMIN_EMAIL
npx wrangler secret put ADMIN_PASSWORD
```

Until the three secrets are set, the API answers 503 with what is missing. Setting a secret restarts the API with it.

To try the Cloudflare version locally first, put the same three values in `backend/.dev.vars` (one `NAME=value` per line; git ignores it) and run `npm run dev:cloudflare`, then `node scripts/smoke.mjs http://127.0.0.1:8787 .dev.vars`.

Free-plan limits worth knowing: 100,000 requests a day, and a small CPU budget per request. Password hashing (scrypt) is the heaviest step, so sign-up and login are the requests most likely to hit that budget.

## API

All event and booking endpoints need `Authorization: Bearer <token>`. Errors come back as `{ "error": "message" }`.

| Method | Path | Who | Notes |
|--------|------|-----|-------|
| POST | `/api/auth/register` | anyone | `{ name, email, password }` → `{ token, user }` (201) |
| POST | `/api/auth/login` | anyone | `{ email, password }` → `{ token, user }`; 429 after 10 wrong passwords for one account from one address in 15 minutes (unknown emails are not counted, so they cannot fill memory) |
| GET | `/api/events` | user | upcoming events, soonest first |
| GET | `/api/events/search` | user | query: `name`, `venue` (partial, case-insensitive), `category`, `from`, `to` (ISO dates), `minPrice`, `maxPrice`; all optional, combined with AND |
| POST | `/api/events` | admin | `{ code, name, venue, category, startsAt, price, seats, posterUrl?, gallery? }` (201); 409 on duplicate code. `posterUrl` is optional and must be http(s); an `.mp4`/`.webm` URL shows as a muted looping video. `gallery` is an optional list of up to 10 more http(s) image/video URLs. `price` has at most 2 decimals, so the price shown is the price charged |
| PUT | `/api/events/:id` | admin | any subset of the fields above; 409 on duplicate code |
| DELETE | `/api/events/:id` | admin | 204; 409 if the event has any booking, cancelled ones included, so customers never lose a booking record (cancel the event instead) |
| POST | `/api/events/:id/cancel` | admin | Cancels the event and every booking on it → `{ event, cancelledBookings }`. The event is hidden and closed for booking but kept, so customers see "Event cancelled" in My bookings; 409 if already cancelled |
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
- **On Cloudflare, one Durable Object holds the whole database.** Requests to it run one at a time, which is plenty for a demo but is the ceiling if traffic grows; the failed-login counts live in its memory and reset when it restarts.
- **Known limit:** the role is read from the token, so a demoted admin keeps admin rights until the token expires (1 day).

## UI design

A flat, Material-inspired look built for scanning and fast booking, not visual effects:

- **Landing page.** Signed-out visitors see a full-screen hero first, modelled on the dark concert landing pages popular on Dribbble: a large uppercase headline over a full-screen wallpaper of six free event videos (a concert crowd, football, a singer on stage, a marathon, a Bollywood stage and tennis) played one after another, 8 seconds each, fading through black. One video player plays them in turn and the rest of the landing page uses photos: measured in the browser, any other loaded video on the page, even a paused one, left the wallpaper stuck about 45% of the time; with none it plays without stalling. With reduce motion set, a still photo shows instead. Beside the headline, a "Top live moments" reel plays seven concert and event videos (Coldplay at River Plate, The 1975 at Madison Square Garden, The Weeknd at iHeart, a KKR last-over finish, football in 4K, Samay Raina's stand-up and the ASFA conference) in the privacy-enhanced youtube-nocookie player, muted, with its controls visible; a note says they play from the artists' YouTube channels. Each plays only its best part (the 40 s YouTube's "most replayed" graph marks), then slides to the next; arrows go back and forward, and a thumbnail with "Loading…" covers the slow start of the first clip. Two players take turns: while one plays, the other loads the next clip and waits paused, so each change takes just the 0.7 s slide (measured; it was 2-2.7 s with one player). The YouTube player runs in its own process, so measured with both playing the wallpaper still never stalls. Below come a scrolling offers ticker, an endless wall of event photos, category tiles that slide through their photos, and a closing call to action. Every button opens the login or registration form; "Back to home" returns. Each perk in the offers ticker is true of the booking flow (no fees, free cancellation, price locked at booking); there are no promo codes, so none are advertised.

- **One dark, cinematic theme, one accent.** The whole app is dark, like the landing page, so posters and videos stand out the way they do in a cinema lobby; a single rose accent marks every primary action. The only effects are a soft, heavily blurred glow of the first featured photo behind the top of the events page, cards that lift and zoom their poster on hover (off under reduced motion), and the dark scrim that keeps text readable over carousel posters. Checked with no sideways scrolling and tap targets of at least 40px from 320px phones and landscape phones to 2560px screens.
- **Posters first.** Events show as 2:3 poster cards in a 2–5 column grid. Events without a poster get a flat, category-coloured one with the event name, so the grid never has holes.
- **Scan order on each card:** category, title, showtime, venue, price, then the Book button. "Only N left", "Sold out" and "Started" badges sit on the poster; the button itself says why booking is unavailable.
- **Fast filtering.** Category and date chips ("Today", "Next 7 days", …) apply at once; venue, price and custom dates sit under "More filters".
- **Endless "Happening soon" carousel.** Advances one card every 5 s and loops forever without rewinding (the cards are rendered twice and the view jumps back by one set, which looks identical). It holds still while hovered or focused.
- **Motion.** Modelled on DICE and the motion guidance in Material, Fluent and Carbon: short (0.2-0.5 s), ease-out, and only where it explains a change. Dialogs rise in over a blurred backdrop (a bottom sheet slides up on phones), toasts slide up, switching pages cross-fades (the View Transitions API), buttons and chips press in slightly, loading shows shimmering skeleton cards in the real layout, event cards rise in one after another, the landing headline arrives line by line, and lower landing sections rise as they scroll into view (CSS scroll timelines; other browsers show them as is). It is all CSS apart from the cross-fade, and none of it runs with reduce motion set.
- **Sliding galleries.** Each event can have a gallery of extra photos and videos. Its poster then slides through the poster and every gallery item in a loop, in the grid, the carousel and the checkout, with dots showing the position. Videos are muted, loop, and play only while their slide is showing.
- **Reduce motion.** With the system "reduce motion" setting on, nothing slides and videos stay paused.
- **Two-step booking.** Book opens a checkout dialog with a −/+ ticket stepper, the live total, and Confirm.
- **Every screen size.** Checked at 320 px phones, landscape phones, tablets, laptops and 1920 px monitors: the grid goes from 2 to 6 columns and the carousel shows 1 to 4 cards. On phones, dialogs become bottom sheets with full-width buttons. Tap targets are at least 40 px (44 px on touch screens), inputs use 16 px text so iOS does not zoom in, carousel arrows are hidden on touch screens (swipe instead), and animations respect "reduce motion".
- **Accessible by default.** Text and badges meet WCAG AA contrast, chips expose `aria-pressed`, dialogs are native `<dialog>` (focus trap, Escape to close), and the carousel scrolls by swipe, trackpad or its arrow buttons.
- **Not built:** seat maps. The API tracks a seat *count* per event, not numbered seats, so "picking seats" means choosing how many.

## Test report

110 API tests and 5 frontend tests (`npm test` in `frontend`: date-range handling, the admin form leaving out unchanged seats, and the category list matching the API's), all passing. API coverage: 99% of lines, 94% of branches. Full output: [docs/test-report.txt](docs/test-report.txt).

```
ℹ tests 110
ℹ pass 110
ℹ fail 0
ℹ file         | line % | branch % | funcs %
ℹ  app.js      | 100.00 |    50.00 |   66.67
ℹ  auth.js     |  98.51 |    95.83 |  100.00
ℹ  bookings.js | 100.00 |    96.67 |  100.00
ℹ  db.js       | 100.00 |   100.00 |  100.00
ℹ  errors.js   | 100.00 |   100.00 |  100.00
ℹ  events.js   | 100.00 |    95.83 |  100.00
ℹ  seed.js     |  96.25 |    85.71 |  100.00
ℹ all files    |  99.06 |    94.22 |   98.18
```

The frontend has five automated tests (the date-range query builder, run in the India time zone; the admin form's save data, which must leave out seats the admin did not change; and its category list, which must match the API's); the rest was checked by hand in the browser (login, booking through the checkout dialog, cancelling, adding seats, duplicate-code error, filter chips, sold-out card, mobile layout).

## Screenshots

![Landing page](docs/screenshots/landing.jpg)

| Poster grid | Checkout dialog |
|---|---|
| ![Poster grid](docs/screenshots/poster-grid.jpg) | ![Booking dialog](docs/screenshots/booking-dialog.jpg) |
| **My bookings** | **Admin: edit event and add seats** |
| ![My bookings](docs/screenshots/my-bookings.jpg) | ![Edit event dialog](docs/screenshots/admin-edit.jpg) |

<img src="docs/screenshots/mobile.jpg" alt="Mobile layout" width="300">

Demo media: photos from [Pexels](https://www.pexels.com/license/) and videos from [Mixkit](https://mixkit.co/license/), both free to use. They are linked, not stored in this repository; `npm run seed` sets them on the demo events, or set your own through the admin form.

## Development history (TDD)

The backend was built test-first; the commit history shows each red → green step:

```
chore: scaffold Express API with SQLite schema and test harness
test(auth): ... (red)        → feat(auth): ...
test(events): ... (red)      → feat(events): ...
test(bookings): ... (red)    → feat(bookings): ...
feat(frontend): ...
test(events): poster URL (red) → feat(events): poster URL
test(bookings): poster in my bookings (red) → feat(bookings): ...
feat(frontend): flat poster-first redesign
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
- I then asked it to redesign the UI as a flat, Material-inspired, poster-first layout with a carousel,
  for fast browsing and booking. It added an optional poster URL to the API (test-first), rebuilt the
  frontend around poster cards, filter chips and a checkout dialog, and re-checked everything in the browser.
- It drafted this README and generated the test report.

**Reflection:**

<!-- Write this part yourself: what you reviewed or changed, what you would have done differently,
     and how working with the AI affected your speed and your understanding of the code. -->
