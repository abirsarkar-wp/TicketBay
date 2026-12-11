import { Router } from 'express';
import { requireAdmin } from './auth.js';
import { transaction } from './db.js';
import { HttpError, isNonEmptyString } from './errors.js';

export const CATEGORIES = ['concert', 'conference', 'sports', 'theatre'];

/** Checks a full event and returns it normalized (trimmed text, UTC ISO date). Throws 400 on the first bad field. */
export function validateEvent(event) {
  for (const field of ['code', 'name', 'venue']) {
    if (!isNonEmptyString(event[field])) throw new HttpError(400, `${field} is required`);
  }
  if (!CATEGORIES.includes(event.category)) {
    throw new HttpError(400, `category must be one of: ${CATEGORIES.join(', ')}`);
  }
  if (typeof event.startsAt !== 'string' || Number.isNaN(Date.parse(event.startsAt))) {
    throw new HttpError(400, 'startsAt must be a valid date and time');
  }
  // At most 2 decimals: a price in fractions of a paisa would show one total and charge another after rounding.
  if (typeof event.price !== 'number' || !Number.isFinite(event.price) || event.price < 0
    || Math.abs(event.price * 100 - Math.round(event.price * 100)) > 1e-6) {
    throw new HttpError(400, 'price must be a number of at least 0 with at most 2 decimals');
  }
  if (!Number.isSafeInteger(event.seats) || event.seats < 0) {
    throw new HttpError(400, 'seats must be a whole number of at least 0');
  }
  const posterUrl = event.posterUrl === '' || event.posterUrl == null ? null : event.posterUrl;
  if (posterUrl !== null && !isHttpUrl(posterUrl)) {
    throw new HttpError(400, 'posterUrl must be an http(s) image or video URL');
  }
  const gallery = event.gallery ?? [];
  if (!Array.isArray(gallery) || gallery.length > MAX_GALLERY || !gallery.every(isHttpUrl)) {
    throw new HttpError(400, `gallery must be a list of up to ${MAX_GALLERY} http(s) image or video URLs`);
  }
  return {
    code: event.code.trim(),
    name: event.name.trim(),
    venue: event.venue.trim(),
    category: event.category,
    startsAt: new Date(event.startsAt).toISOString(),
    price: event.price,
    seats: event.seats,
    posterUrl,
    gallery,
  };
}

const MAX_GALLERY = 10;

// SQLite has no array type: the gallery is stored as JSON text and parsed on the way out.
const toEvent = (row) => ({ ...row, gallery: JSON.parse(row.gallery) });
const toRow = (event) => ({ ...event, gallery: JSON.stringify(event.gallery) });

// Only http(s), so a stored URL can never become a javascript: link in the browser.
const isHttpUrl = (value) => typeof value === 'string' && /^https?:$/.test(URL.parse(value)?.protocol);

/** Parses an optional query-string value; returns undefined when it is absent. */
function queryValue(query, key, parse) {
  const raw = query[key];
  if (typeof raw !== 'string' || raw.trim() === '') return undefined;
  const value = parse(raw.trim());
  if (value === undefined) throw new HttpError(400, `${key} is not valid`);
  return value;
}
const asNumber = (raw) => (Number.isFinite(Number(raw)) ? Number(raw) : undefined);
const asIsoDate = (raw) => (Number.isNaN(Date.parse(raw)) ? undefined : new Date(raw).toISOString());
const asText = (raw) => raw;

/** Event routes, mounted at /api/events behind requireAuth. */
export function eventRoutes(db) {
  const router = Router();

  const findEvent = (id) => {
    const event = db.prepare('SELECT * FROM events WHERE id = ?').get(id);
    if (!event) throw new HttpError(404, 'Event not found');
    return toEvent(event);
  };

  const assertCodeIsFree = (code, ownId = null) => {
    const taken = db.prepare('SELECT 1 FROM events WHERE code = ? AND id IS NOT ?').get(code, ownId);
    if (taken) throw new HttpError(409, `An event with event code "${code}" already exists`);
  };

  router.get('/', (req, res) => {
    res.json(db.prepare("SELECT * FROM events WHERE startsAt > ? AND status = 'scheduled' ORDER BY startsAt").all(new Date().toISOString()).map(toEvent));
  });

  router.get('/search', (req, res) => {
    // Each filter is optional; present ones are ANDed together.
    const filters = [
      ['status = ?', 'scheduled'], // cancelled events are never offered
      ['instr(lower(name), lower(?)) > 0', queryValue(req.query, 'name', asText)],
      ['instr(lower(venue), lower(?)) > 0', queryValue(req.query, 'venue', asText)],
      ['category = ?', queryValue(req.query, 'category', asText)],
      ['startsAt >= ?', queryValue(req.query, 'from', asIsoDate)],
      ['startsAt <= ?', queryValue(req.query, 'to', asIsoDate)],
      ['price >= ?', queryValue(req.query, 'minPrice', asNumber)],
      ['price <= ?', queryValue(req.query, 'maxPrice', asNumber)],
    ].filter(([, value]) => value !== undefined);

    const where = `WHERE ${filters.map(([sql]) => sql).join(' AND ')}`;
    const params = filters.map(([, value]) => value);
    res.json(db.prepare(`SELECT * FROM events ${where} ORDER BY startsAt`).all(...params).map(toEvent));
  });

  router.post('/', requireAdmin, (req, res) => {
    const event = validateEvent(req.body ?? {});
    assertCodeIsFree(event.code);
    const { lastInsertRowid } = db.prepare(`
      INSERT INTO events (code, name, venue, category, startsAt, price, seats, posterUrl, gallery)
      VALUES (:code, :name, :venue, :category, :startsAt, :price, :seats, :posterUrl, :gallery)
    `).run(toRow(event));
    res.status(201).json(findEvent(lastInsertRowid));
  });

  router.put('/:id', requireAdmin, (req, res) => {
    const existing = findEvent(req.params.id);
    const event = validateEvent({ ...existing, ...req.body });
    assertCodeIsFree(event.code, existing.id);
    db.prepare(`
      UPDATE events SET code = :code, name = :name, venue = :venue, category = :category,
        startsAt = :startsAt, price = :price, seats = :seats, posterUrl = :posterUrl,
        gallery = :gallery
      WHERE id = :id
    `).run({ ...toRow(event), id: existing.id });
    res.json(findEvent(existing.id));
  });

  router.delete('/:id', requireAdmin, (req, res) => {
    const event = findEvent(req.params.id);
    // Deleting would erase customers' bookings with it (ON DELETE CASCADE), cancelled ones included, leaving them no record.
    const { bookings } = db.prepare('SELECT COUNT(*) AS bookings FROM bookings WHERE eventId = ?').get(event.id);
    if (bookings > 0) throw new HttpError(409, `This event has ${bookings} booking${bookings === 1 ? '' : 's'}, so deleting it would erase customers' records. Cancel the event instead.`);
    db.prepare('DELETE FROM events WHERE id = ?').run(event.id);
    res.status(204).end();
  });

  // Cancels the event and every booking on it at once. The event row stays (hidden and closed for booking),
  // so customers still see their cancelled tickets in My bookings.
  router.post('/:id/cancel', requireAdmin, (req, res) => {
    const event = findEvent(req.params.id);
    if (event.status === 'cancelled') throw new HttpError(409, 'This event is already cancelled');
    const cancelledBookings = transaction(db, () => {
      db.prepare("UPDATE events SET status = 'cancelled' WHERE id = ?").run(event.id);
      return Number(db.prepare("UPDATE bookings SET status = 'cancelled' WHERE eventId = ? AND status = 'confirmed'").run(event.id).changes);
    });
    res.json({ event: findEvent(event.id), cancelledBookings });
  });

  router.post('/:id/add-seats', requireAdmin, (req, res) => {
    const { seats } = req.body ?? {};
    if (!Number.isSafeInteger(seats) || seats < 1) throw new HttpError(400, 'seats must be a whole number of at least 1');
    const event = findEvent(req.params.id);
    db.prepare('UPDATE events SET seats = seats + ? WHERE id = ?').run(seats, event.id);
    res.json(findEvent(event.id));
  });

  return router;
}
