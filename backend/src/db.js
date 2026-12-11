/** Opens (or creates) the SQLite database file at `path`, with the schema in place. */
export function openDb(path) {
  // Loaded here, not imported at the top: Cloudflare has no node:sqlite and hands its own database to createSchema.
  const { DatabaseSync } = process.getBuiltinModule('node:sqlite');
  return createSchema(new DatabaseSync(path));
}

/**
 * Makes sure the schema exists in `db` and returns it.
 * Columns are camelCase so rows can be returned by the API as they come out of SQLite.
 */
export function createSchema(db) {
  db.exec(`
    PRAGMA foreign_keys = ON;

    CREATE TABLE IF NOT EXISTS users (
      id           INTEGER PRIMARY KEY,
      name         TEXT NOT NULL,
      email        TEXT NOT NULL UNIQUE,
      passwordHash TEXT NOT NULL,
      role         TEXT NOT NULL DEFAULT 'user' CHECK (role IN ('user', 'admin'))
    );

    CREATE TABLE IF NOT EXISTS events (
      id       INTEGER PRIMARY KEY,
      code     TEXT NOT NULL UNIQUE,
      name     TEXT NOT NULL,
      venue    TEXT NOT NULL,
      category TEXT NOT NULL,
      startsAt TEXT NOT NULL, -- ISO-8601 UTC, so string comparison is chronological
      price    REAL NOT NULL CHECK (price >= 0),
      seats    INTEGER NOT NULL CHECK (seats >= 0),
      posterUrl TEXT,
      gallery  TEXT NOT NULL DEFAULT '[]', -- JSON array of extra image/video URLs
      status   TEXT NOT NULL DEFAULT 'scheduled' CHECK (status IN ('scheduled', 'cancelled')) -- a cancelled event stays so its bookings keep their record
    );

    CREATE TABLE IF NOT EXISTS bookings (
      id         INTEGER PRIMARY KEY,
      userId     INTEGER NOT NULL REFERENCES users(id),
      eventId    INTEGER NOT NULL REFERENCES events(id) ON DELETE CASCADE,
      tickets    INTEGER NOT NULL CHECK (tickets >= 1),
      totalPrice REAL NOT NULL,
      bookedAt   TEXT NOT NULL,
      status     TEXT NOT NULL CHECK (status IN ('confirmed', 'cancelled'))
    );
    -- "My bookings" looks bookings up by user, and cancelling or deleting an event by event.
    CREATE INDEX IF NOT EXISTS bookings_userId ON bookings(userId);
    CREATE INDEX IF NOT EXISTS bookings_eventId ON bookings(eventId);
  `);
  // Databases created before posters, galleries and cancelling existed lack these columns.
  for (const [column, definition] of [['posterUrl', 'TEXT'], ['gallery', "TEXT NOT NULL DEFAULT '[]'"], ['status', "TEXT NOT NULL DEFAULT 'scheduled' CHECK (status IN ('scheduled', 'cancelled'))"]]) {
    if (!db.prepare('SELECT 1 FROM pragma_table_info(?) WHERE name = ?').get('events', column)) {
      db.exec(`ALTER TABLE events ADD COLUMN ${column} ${definition}`);
    }
  }
  return db;
}

/** Runs `fn` inside a transaction: every write in it lands, or none does. */
export function transaction(db, fn) {
  if (db.transactionSync) return db.transactionSync(fn); // Cloudflare's SQLite refuses BEGIN and does this instead
  db.exec('BEGIN');
  try {
    const result = fn();
    db.exec('COMMIT');
    return result;
  } catch (err) {
    db.exec('ROLLBACK');
    throw err;
  }
}
