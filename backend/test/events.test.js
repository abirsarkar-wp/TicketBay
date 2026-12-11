import { describe, it, beforeEach, afterEach } from 'node:test';
import assert from 'node:assert/strict';
import { startServer, registerUser, adminToken, sampleEvent, daysFromNow } from './helpers.js';

describe('Events', () => {
  let ctx, admin, user;
  beforeEach(async () => {
    ctx = await startServer();
    admin = await adminToken(ctx);
    user = await registerUser(ctx.api);
  });
  afterEach(() => ctx.close());

  const create = (event, token = admin) => ctx.api('POST', '/api/events', { token, body: event });

  describe('POST /api/events', () => {
    it('lets an admin create an event and returns it with an id', async () => {
      const event = sampleEvent();
      const res = await create(event);

      assert.equal(res.status, 201);
      assert.deepEqual(res.body, { id: 1, ...event, status: 'scheduled' });
    });

    it('forbids regular users with 403', async () => {
      const res = await create(sampleEvent(), user);
      assert.equal(res.status, 403);
    });

    it('rejects a duplicate event code with 409 and a clear error', async () => {
      await create(sampleEvent());
      const res = await create(sampleEvent({ name: 'Another show' }));

      assert.equal(res.status, 409);
      assert.match(res.body.error, /event code .*already exists/i);
    });

    it('stores the date and time in UTC ISO format', async () => {
      const res = await create(sampleEvent({ startsAt: '2030-05-01T18:30:00+05:30' }));
      assert.equal(res.body.startsAt, '2030-05-01T13:00:00.000Z');
    });

    it('makes the poster image optional', async () => {
      const { posterUrl, ...withoutPoster } = sampleEvent();
      const missing = await create(withoutPoster);
      const blank = await create(sampleEvent({ code: 'BLANK', posterUrl: '' }));

      assert.equal(missing.status, 201);
      assert.equal(missing.body.posterUrl, null);
      assert.equal(blank.body.posterUrl, null);
    });

    for (const posterUrl of ['javascript:alert(1)', 'not a url', 'ftp://files.example.com/a.jpg', 42]) {
      it(`rejects posterUrl = ${JSON.stringify(posterUrl)} with 400`, async () => {
        const res = await create(sampleEvent({ posterUrl }));
        assert.equal(res.status, 400);
        assert.match(res.body.error, /posterUrl/);
      });
    }

    it('lets an update remove the poster', async () => {
      await create(sampleEvent());
      const res = await ctx.api('PUT', '/api/events/1', { token: admin, body: { posterUrl: null } });
      assert.equal(res.body.posterUrl, null);
    });

    it('stores a gallery of extra image and video URLs, in order', async () => {
      await create(sampleEvent());
      const list = await ctx.api('GET', '/api/events', { token: user });
      assert.deepEqual(list.body[0].gallery, sampleEvent().gallery);
    });

    it('defaults the gallery to an empty list', async () => {
      const { gallery, ...withoutGallery } = sampleEvent();
      const res = await create(withoutGallery);
      assert.deepEqual(res.body.gallery, []);
    });

    for (const gallery of [
      'https://images.example.com/a.jpg',
      ['javascript:alert(1)'],
      [42],
      Array.from({ length: 11 }, (_, i) => `https://images.example.com/${i}.jpg`),
    ]) {
      it(`rejects gallery = ${JSON.stringify(gallery).slice(0, 40)} with 400`, async () => {
        const res = await create(sampleEvent({ gallery }));
        assert.equal(res.status, 400);
        assert.match(res.body.error, /gallery/);
      });
    }

    it('lets an update replace the gallery and keeps it when not sent', async () => {
      await create(sampleEvent());
      const replaced = await ctx.api('PUT', '/api/events/1', { token: admin, body: { gallery: ['https://images.example.com/new.jpg'] } });
      const kept = await ctx.api('PUT', '/api/events/1', { token: admin, body: { name: 'Renamed' } });

      assert.deepEqual(replaced.body.gallery, ['https://images.example.com/new.jpg']);
      assert.deepEqual(kept.body.gallery, ['https://images.example.com/new.jpg']);
    });

    for (const [field, value] of [
      ['code', ''],
      ['name', '   '],
      ['venue', undefined],
      ['category', 'picnic'],
      ['startsAt', 'next tuesday'],
      ['price', -1],
      ['price', '10'],
      ['price', 1.005],
      ['seats', 2.5],
      ['seats', -3],
      ['seats', 1e300],
    ]) {
      it(`rejects ${field} = ${JSON.stringify(value)} with 400`, async () => {
        const res = await create(sampleEvent({ [field]: value }));
        assert.equal(res.status, 400);
        assert.match(res.body.error, new RegExp(field, 'i'));
      });
    }
  });

  describe('GET /api/events', () => {
    it('lists only upcoming events, soonest first', async () => {
      await create(sampleEvent({ code: 'LATER', startsAt: daysFromNow(20) }));
      await create(sampleEvent({ code: 'PAST', startsAt: daysFromNow(-1) }));
      await create(sampleEvent({ code: 'SOON', startsAt: daysFromNow(2) }));

      const res = await ctx.api('GET', '/api/events', { token: user });

      assert.equal(res.status, 200);
      assert.deepEqual(res.body.map((e) => e.code), ['SOON', 'LATER']);
    });
  });

  describe('GET /api/events/search', () => {
    beforeEach(async () => {
      await create(sampleEvent({ code: 'A', name: 'Jazz Evening', venue: 'Blue Hall', category: 'concert', price: 30, startsAt: daysFromNow(5) }));
      await create(sampleEvent({ code: 'B', name: 'Tech Summit', venue: 'Expo Centre', category: 'conference', price: 200, startsAt: daysFromNow(10) }));
      await create(sampleEvent({ code: 'C', name: 'Derby Final', venue: 'Blue Stadium', category: 'sports', price: 80, startsAt: daysFromNow(15) }));
    });

    const search = async (query) => {
      const res = await ctx.api('GET', `/api/events/search?${new URLSearchParams(query)}`, { token: user });
      assert.equal(res.status, 200);
      return res.body.map((e) => e.code);
    };

    it('matches part of the name, ignoring case', async () => {
      assert.deepEqual(await search({ name: 'jazz' }), ['A']);
    });

    it('matches part of the venue', async () => {
      assert.deepEqual(await search({ venue: 'blue' }), ['A', 'C']);
    });

    it('filters by category', async () => {
      assert.deepEqual(await search({ category: 'conference' }), ['B']);
    });

    it('filters by date range (inclusive)', async () => {
      assert.deepEqual(await search({ from: daysFromNow(7), to: daysFromNow(20) }), ['B', 'C']);
    });

    it('filters by price range (inclusive)', async () => {
      assert.deepEqual(await search({ minPrice: 30, maxPrice: 80 }), ['A', 'C']);
    });

    it('combines filters', async () => {
      assert.deepEqual(await search({ venue: 'blue', maxPrice: 50 }), ['A']);
    });

    it('returns every event when no filter is given', async () => {
      assert.deepEqual(await search({}), ['A', 'B', 'C']);
    });

    it('rejects a non-numeric price with 400', async () => {
      const res = await ctx.api('GET', '/api/events/search?minPrice=cheap', { token: user });
      assert.equal(res.status, 400);
    });

    it('rejects an invalid date with 400', async () => {
      const res = await ctx.api('GET', '/api/events/search?from=someday', { token: user });
      assert.equal(res.status, 400);
    });
  });

  describe('PUT /api/events/:id', () => {
    it('updates only the fields sent', async () => {
      await create(sampleEvent());
      const res = await ctx.api('PUT', '/api/events/1', { token: admin, body: { name: 'Rock Night II', price: 60 } });

      assert.equal(res.status, 200);
      assert.deepEqual(res.body, { id: 1, ...sampleEvent(), name: 'Rock Night II', price: 60, startsAt: res.body.startsAt, status: 'scheduled' });
    });

    it('lets an event keep its own code', async () => {
      await create(sampleEvent());
      const res = await ctx.api('PUT', '/api/events/1', { token: admin, body: { code: 'ROCK-2027' } });
      assert.equal(res.status, 200);
    });

    it('rejects a code another event already has with 409', async () => {
      await create(sampleEvent({ code: 'ONE' }));
      await create(sampleEvent({ code: 'TWO' }));
      const res = await ctx.api('PUT', '/api/events/2', { token: admin, body: { code: 'ONE' } });

      assert.equal(res.status, 409);
      assert.match(res.body.error, /already exists/i);
    });

    it('keeps seats booked since the form opened when the update leaves seats out', async () => {
      await create(sampleEvent({ seats: 100 }));
      await ctx.api('POST', '/api/events/1/book', { token: user, body: { tickets: 20 } });
      const res = await ctx.api('PUT', '/api/events/1', { token: admin, body: { name: 'Rock Night (renamed)' } });

      assert.equal(res.body.seats, 80);
    });

    it('validates the merged event', async () => {
      await create(sampleEvent());
      const res = await ctx.api('PUT', '/api/events/1', { token: admin, body: { seats: -1 } });
      assert.equal(res.status, 400);
    });

    it('returns 404 for an unknown event', async () => {
      const res = await ctx.api('PUT', '/api/events/99', { token: admin, body: { name: 'x' } });
      assert.equal(res.status, 404);
    });

    it('forbids regular users with 403', async () => {
      await create(sampleEvent());
      const res = await ctx.api('PUT', '/api/events/1', { token: user, body: { name: 'x' } });
      assert.equal(res.status, 403);
    });
  });

  describe('DELETE /api/events/:id', () => {
    it('deletes the event', async () => {
      await create(sampleEvent());
      const res = await ctx.api('DELETE', '/api/events/1', { token: admin });
      const list = await ctx.api('GET', '/api/events', { token: admin });

      assert.equal(res.status, 204);
      assert.deepEqual(list.body, []);
    });

    it('returns 404 for an unknown event', async () => {
      const res = await ctx.api('DELETE', '/api/events/99', { token: admin });
      assert.equal(res.status, 404);
    });

    it('forbids regular users with 403', async () => {
      await create(sampleEvent());
      const res = await ctx.api('DELETE', '/api/events/1', { token: user });
      assert.equal(res.status, 403);
    });
  });

  describe('POST /api/events/:id/add-seats', () => {
    it('adds seats to the event', async () => {
      await create(sampleEvent({ seats: 10 }));
      const res = await ctx.api('POST', '/api/events/1/add-seats', { token: admin, body: { seats: 50 } });

      assert.equal(res.status, 200);
      assert.equal(res.body.seats, 60);
    });

    for (const seats of [0, -5, 1.5, '10', undefined]) {
      it(`rejects seats = ${JSON.stringify(seats)} with 400`, async () => {
        await create(sampleEvent({ seats: 10 }));
        const res = await ctx.api('POST', '/api/events/1/add-seats', { token: admin, body: { seats } });
        assert.equal(res.status, 400);
      });
    }

    it('returns 404 for an unknown event', async () => {
      const res = await ctx.api('POST', '/api/events/99/add-seats', { token: admin, body: { seats: 5 } });
      assert.equal(res.status, 404);
    });

    it('forbids regular users with 403', async () => {
      await create(sampleEvent());
      const res = await ctx.api('POST', '/api/events/1/add-seats', { token: user, body: { seats: 5 } });
      assert.equal(res.status, 403);
    });
  });
});
