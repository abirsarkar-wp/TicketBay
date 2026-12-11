import { describe, it } from 'node:test';
import assert from 'node:assert/strict';
import { openDb, transaction } from '../src/db.js';

describe('transaction', () => {
  it('undoes every write when a later step fails, and passes the error on', () => {
    const db = openDb(':memory:');
    db.prepare(`INSERT INTO events (code, name, venue, category, startsAt, price, seats)
      VALUES ('A', 'A', 'V', 'concert', '2030-01-01T00:00:00.000Z', 10, 5)`).run();
    const seats = () => db.prepare('SELECT seats FROM events').get().seats;

    assert.throws(() => transaction(db, () => {
      db.prepare('UPDATE events SET seats = seats - 2').run();
      throw new Error('booking insert failed');
    }), /booking insert failed/);

    assert.equal(seats(), 5);
    transaction(db, () => db.prepare('UPDATE events SET seats = seats - 2').run());
    assert.equal(seats(), 3); // and the connection is usable again afterwards
  });
});
