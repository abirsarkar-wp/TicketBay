import { describe, it, beforeEach, afterEach } from 'node:test';
import assert from 'node:assert/strict';
import { startServer, registerUser, adminToken, sampleEvent, daysFromNow } from './helpers.js';

describe('Bookings', () => {
  let ctx, admin, user, otherUser;
  beforeEach(async () => {
    ctx = await startServer();
    admin = await adminToken(ctx);
    user = await registerUser(ctx.api, 'user@test.com');
    otherUser = await registerUser(ctx.api, 'other@test.com');
    await ctx.api('POST', '/api/events', { token: admin, body: sampleEvent({ price: 19.99, seats: 10 }) });
  });
  afterEach(() => ctx.close());

  const book = (tickets, { token = user, eventId = 1 } = {}) =>
    ctx.api('POST', `/api/events/${eventId}/book`, { token, body: { tickets } });
  const seatsLeft = () => ctx.db.prepare('SELECT seats FROM events WHERE id = 1').get().seats;
  const moveEventTo = (startsAt) => ctx.db.prepare('UPDATE events SET startsAt = ? WHERE id = 1').run(startsAt);
  const cancel = (bookingId, token = user) => ctx.api('POST', `/api/bookings/${bookingId}/cancel`, { token });

  describe('POST /api/events/:id/book', () => {
    it('books tickets, decreases seats and stores the booking record', async () => {
      const before = Date.now();
      const res = await book(3);

      assert.equal(res.status, 201);
      assert.equal(seatsLeft(), 7);
      assert.equal(res.body.userId, 2); // admin is user 1
      assert.equal(res.body.eventId, 1);
      assert.equal(res.body.tickets, 3);
      assert.equal(res.body.totalPrice, 59.97);
      assert.equal(res.body.status, 'confirmed');
      assert.ok(Date.parse(res.body.bookedAt) >= before - 1000);
    });

    it('keeps the price paid even if the event price changes later', async () => {
      await book(2);
      await ctx.api('PUT', '/api/events/1', { token: admin, body: { price: 500 } });
      const res = await ctx.api('GET', '/api/bookings/me', { token: user });
      assert.equal(res.body[0].totalPrice, 39.98);
    });

    it('allows booking every remaining seat', async () => {
      const res = await book(10);
      assert.equal(res.status, 201);
      assert.equal(seatsLeft(), 0);
    });

    for (const tickets of [0, -1, 1.5, '2', null, undefined, 1e300]) {
      it(`rejects tickets = ${JSON.stringify(tickets)} with 400 and leaves seats unchanged`, async () => {
        const res = await book(tickets);
        assert.equal(res.status, 400);
        assert.match(res.body.error, /whole number/i);
        assert.equal(seatsLeft(), 10);
      });
    }

    it('rejects more tickets than seats available with 400 and leaves seats unchanged', async () => {
      const res = await book(11);
      assert.equal(res.status, 400);
      assert.match(res.body.error, /only 10 seats available/i);
      assert.equal(seatsLeft(), 10);
    });

    it('rejects booking an event that has already started with 400', async () => {
      moveEventTo(daysFromNow(-1));
      const res = await book(1);
      assert.equal(res.status, 400);
      assert.match(res.body.error, /already started/i);
      assert.equal(seatsLeft(), 10);
    });

    it('returns 404 for an unknown event', async () => {
      const res = await book(1, { eventId: 99 });
      assert.equal(res.status, 404);
    });

    it('requires a token', async () => {
      const res = await ctx.api('POST', '/api/events/1/book', { body: { tickets: 1 } });
      assert.equal(res.status, 401);
    });
  });

  describe('GET /api/bookings/me', () => {
    it("lists only the caller's bookings, newest first, with event details", async () => {
      await book(1);
      await book(2, { token: otherUser });
      await book(3);

      const res = await ctx.api('GET', '/api/bookings/me', { token: user });

      assert.equal(res.status, 200);
      assert.deepEqual(res.body.map((b) => b.tickets), [3, 1]);
      assert.equal(res.body[0].eventName, 'Rock Night');
      assert.equal(res.body[0].posterUrl, 'https://images.example.com/rock-night.jpg');
      assert.equal(res.body[0].venue, 'City Arena');
      assert.ok(res.body[0].startsAt);
    });
  });

  describe('DELETE /api/events/:id with bookings', () => {
    it('refuses with 409 while tickets are booked, and keeps the bookings', async () => {
      await book(2);
      const res = await ctx.api('DELETE', '/api/events/1', { token: admin });
      const mine = await ctx.api('GET', '/api/bookings/me', { token: user });

      assert.equal(res.status, 409);
      assert.match(res.body.error, /1 booking.*cancel the event instead/i);
      assert.equal(mine.body.length, 1);
    });

    it('also refuses when the only bookings were cancelled, so their records stay', async () => {
      await book(2);
      await cancel(1);
      const res = await ctx.api('DELETE', '/api/events/1', { token: admin });
      const mine = await ctx.api('GET', '/api/bookings/me', { token: user });

      assert.equal(res.status, 409);
      assert.deepEqual(mine.body.map((b) => b.status), ['cancelled']);
    });
  });

  describe('POST /api/events/:id/cancel', () => {
    const cancelEvent = (token = admin, id = 1) => ctx.api('POST', `/api/events/${id}/cancel`, { token });

    it('cancels every confirmed booking and keeps them in each customer\'s list', async () => {
      await book(2);
      await book(3, { token: otherUser });
      const res = await cancelEvent();
      const mine = await ctx.api('GET', '/api/bookings/me', { token: user });

      assert.equal(res.status, 200);
      assert.equal(res.body.cancelledBookings, 2);
      assert.equal(res.body.event.status, 'cancelled');
      assert.deepEqual(mine.body.map((b) => [b.status, b.eventStatus]), [['cancelled', 'cancelled']]);
    });

    it('hides the event from the list and search, and refuses new bookings', async () => {
      await cancelEvent();
      const list = await ctx.api('GET', '/api/events', { token: user });
      const search = await ctx.api('GET', '/api/events/search?name=rock', { token: user });
      const booking = await book(1);

      assert.deepEqual(list.body, []);
      assert.deepEqual(search.body, []);
      assert.equal(booking.status, 400);
      assert.match(booking.body.error, /cancelled/i);
    });

    it('refuses to cancel the same event twice with 409', async () => {
      await cancelEvent();
      assert.equal((await cancelEvent()).status, 409);
    });

    it('returns 404 for an unknown event and 403 for regular users', async () => {
      assert.equal((await cancelEvent(admin, 99)).status, 404);
      assert.equal((await cancelEvent(user)).status, 403);
    });
  });

  describe('POST /api/bookings/:id/cancel', () => {
    it('marks the booking cancelled and returns its tickets to the event', async () => {
      await book(4);
      const res = await cancel(1);

      assert.equal(res.status, 200);
      assert.equal(res.body.status, 'cancelled');
      assert.equal(seatsLeft(), 10);
    });

    it('refuses to cancel the same booking twice with 409', async () => {
      await book(4);
      await cancel(1);
      const res = await cancel(1);

      assert.equal(res.status, 409);
      assert.match(res.body.error, /already cancelled/i);
      assert.equal(seatsLeft(), 10);
    });

    it("forbids cancelling someone else's booking with 403", async () => {
      await book(4);
      const res = await cancel(1, otherUser);
      assert.equal(res.status, 403);
      assert.equal(seatsLeft(), 6);
    });

    it('forbids an admin from cancelling a user booking with 403', async () => {
      await book(4);
      const res = await cancel(1, admin);
      assert.equal(res.status, 403);
    });

    it('refuses once the event has started with 400', async () => {
      await book(4);
      moveEventTo(daysFromNow(-1));
      const res = await cancel(1);

      assert.equal(res.status, 400);
      assert.match(res.body.error, /already started/i);
      assert.equal(seatsLeft(), 6);
    });

    it('returns 404 for an unknown booking', async () => {
      const res = await cancel(99);
      assert.equal(res.status, 404);
    });
  });
});
