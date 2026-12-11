import { describe, it } from 'node:test';
import { mkdtempSync, rmSync } from 'node:fs';
import { tmpdir } from 'node:os';
import { join } from 'node:path';
import { DatabaseSync } from 'node:sqlite';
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

describe('openDb on a database from an older version', () => {
  it('adds the newer event columns and fills them for existing rows', () => {
    const dir = mkdtempSync(join(tmpdir(), 'ticketbay-'));
    const path = join(dir, 'old.db');
    try {
      // The events table as it was before posters, galleries and cancelling.
      const old = new DatabaseSync(path);
      old.exec(`CREATE TABLE events (id INTEGER PRIMARY KEY, code TEXT NOT NULL UNIQUE, name TEXT NOT NULL, venue TEXT NOT NULL,
        category TEXT NOT NULL, startsAt TEXT NOT NULL, price REAL NOT NULL, seats INTEGER NOT NULL);
        INSERT INTO events VALUES (1, 'OLD', 'Old Show', 'V', 'concert', '2030-01-01T00:00:00.000Z', 10, 5);`);
      old.close();

      const db = openDb(path);
      const row = db.prepare('SELECT posterUrl, gallery, status FROM events WHERE id = 1').get();
      db.close();

      assert.deepEqual({ ...row }, { posterUrl: null, gallery: '[]', status: 'scheduled' });
    } finally {
      rmSync(dir, { recursive: true, force: true });
    }
  });
});
