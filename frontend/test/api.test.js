// Date ranges are the riskiest bit of the UI: a time-zone slip silently drops or shifts a day. Pin India's zone.
process.env.TZ = 'Asia/Kolkata';

import { describe, it } from 'node:test';
import assert from 'node:assert/strict';
import { CATEGORIES, eventBody, toQuery } from '../src/api.js';
import { CATEGORIES as API_CATEGORIES } from '../../backend/src/events.js';

describe('toQuery', () => {
  it('turns a local day into the whole day in UTC and skips empty filters', () => {
    const query = new URLSearchParams(toQuery({ name: 'jazz', category: '', from: '2026-12-11', to: '2026-12-11' }));
    assert.equal(query.get('name'), 'jazz');
    assert.equal(query.has('category'), false);
    assert.equal(query.get('from'), '2026-12-10T18:30:00.000Z'); // 00:00 IST
    assert.equal(query.get('to'), '2026-12-11T18:29:59.999Z'); // 23:59:59.999 IST
  });

  it('is empty when no filter is set', () => {
    assert.equal(toQuery({ name: '', from: '', to: '' }), '');
  });
});

describe('eventBody', () => {
  const form = { code: 'ROCK', name: 'Rock', venue: 'Arena', category: 'concert', startsAt: '2026-12-20T19:30',
    price: '499.50', seats: 500, posterUrl: '  ', gallery: 'https://a.example/1.jpg\n\n  https://a.example/2.mp4 ' };

  it('leaves out seats the admin did not change, so bookings made meanwhile are kept', () => {
    assert.equal('seats' in eventBody(form, { id: 1, seats: 500 }), false);
    assert.equal(eventBody({ ...form, seats: '520' }, { id: 1, seats: 500 }).seats, 520);
    assert.equal(eventBody(form, {}).seats, 500); // a new event always sends its seats
  });

  it('converts the rest for the API', () => {
    const body = eventBody(form, {});
    assert.equal(body.startsAt, '2026-12-20T14:00:00.000Z');
    assert.equal(body.price, 499.5);
    assert.equal(body.posterUrl, null);
    assert.deepEqual(body.gallery, ['https://a.example/1.jpg', 'https://a.example/2.mp4']);
  });
});

it('lists the same categories as the API', () => {
  // The frontend keeps its own copy for the filter chips and the admin form; the API rejects any other category.
  assert.deepEqual(CATEGORIES, API_CATEGORIES);
});
