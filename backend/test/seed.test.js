import { describe, it } from 'node:test';
import assert from 'node:assert/strict';
import { openDb } from '../src/db.js';
import { seed } from '../src/seed.js';

describe('demo seed', () => {
  it('adds 30+ valid upcoming events across many cities, and is safe to run twice', () => {
    const db = openDb(':memory:');
    const added = seed(db);
    const again = seed(db);
    const events = db.prepare('SELECT * FROM events').all();
    const cities = new Set(events.map((e) => e.venue.split(', ').at(-1)));

    assert.ok(added >= 30, `added ${added}`);
    assert.equal(again, 0);
    assert.equal(events.length, added);
    assert.ok(cities.size >= 20, `only ${cities.size} cities`);
    assert.ok(events.every((e) => Date.parse(e.startsAt) > Date.now()));
    assert.ok(events.every((e) => Array.isArray(JSON.parse(e.gallery))));
  });
});
