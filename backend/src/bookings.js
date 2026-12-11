import { Router } from 'express';
import { transaction } from './db.js';
import { HttpError } from './errors.js';

const hasStarted = (event) => Date.parse(event.startsAt) <= Date.now();

// Prices are REAL, so round to cents: 19.99 * 3 must be 59.97, not 59.970000000000006.
const totalFor = (price, tickets) => Math.round(price * tickets * 100) / 100;

/** Booking routes, mounted at /api behind requireAuth. */
export function bookingRoutes(db) {
  const router = Router();
  const findBooking = (id) => db.prepare('SELECT * FROM bookings WHERE id = ?').get(id);

  router.post('/events/:id/book', (req, res) => {
    const event = db.prepare('SELECT * FROM events WHERE id = ?').get(req.params.id);
    if (!event) throw new HttpError(404, 'Event not found');
    if (event.status === 'cancelled') throw new HttpError(400, 'This event has been cancelled');
    if (hasStarted(event)) throw new HttpError(400, 'This event has already started and can no longer be booked');

    const { tickets } = req.body ?? {};
    if (!Number.isSafeInteger(tickets) || tickets < 1) throw new HttpError(400, 'tickets must be a whole number of at least 1');
    if (tickets > event.seats) throw new HttpError(400, `Only ${event.seats} seats available`);

    const bookingId = transaction(db, () => {
      db.prepare('UPDATE events SET seats = seats - ? WHERE id = ?').run(tickets, event.id);
      return db.prepare(`
        INSERT INTO bookings (userId, eventId, tickets, totalPrice, bookedAt, status)
        VALUES (?, ?, ?, ?, ?, 'confirmed')
      `).run(req.user.id, event.id, tickets, totalFor(event.price, tickets), new Date().toISOString()).lastInsertRowid;
    });
    res.status(201).json(findBooking(bookingId));
  });

  router.get('/bookings/me', (req, res) => {
    res.json(db.prepare(`
      SELECT b.*, e.name AS eventName, e.venue, e.category, e.startsAt, e.posterUrl, e.status AS eventStatus
      FROM bookings b JOIN events e ON e.id = b.eventId
      WHERE b.userId = ?
      ORDER BY b.bookedAt DESC, b.id DESC
    `).all(req.user.id));
  });

  router.post('/bookings/:id/cancel', (req, res) => {
    const booking = findBooking(req.params.id);
    if (!booking) throw new HttpError(404, 'Booking not found');
    if (booking.userId !== req.user.id) throw new HttpError(403, 'You can only cancel your own bookings');
    if (booking.status === 'cancelled') throw new HttpError(409, 'This booking is already cancelled');
    const event = db.prepare('SELECT startsAt FROM events WHERE id = ?').get(booking.eventId);
    if (hasStarted(event)) throw new HttpError(400, 'This event has already started, so the booking cannot be cancelled');

    transaction(db, () => {
      db.prepare("UPDATE bookings SET status = 'cancelled' WHERE id = ?").run(booking.id);
      db.prepare('UPDATE events SET seats = seats + ? WHERE id = ?').run(booking.tickets, booking.eventId);
    });
    res.json(findBooking(booking.id));
  });

  return router;
}
