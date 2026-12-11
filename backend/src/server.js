import { openDb } from './db.js';
import { createApp } from './app.js';
import { ensureAdmin } from './auth.js';

const { JWT_SECRET, DB_PATH = 'events.db', PORT = 4000, ADMIN_EMAIL, ADMIN_PASSWORD } = process.env;

if (!JWT_SECRET) {
  console.error('JWT_SECRET is not set. Copy .env.example to .env and fill it in.');
  process.exit(1);
}

const db = openDb(DB_PATH);
if (ADMIN_EMAIL && ADMIN_PASSWORD) ensureAdmin(db, ADMIN_EMAIL, ADMIN_PASSWORD);

createApp({ db, jwtSecret: JWT_SECRET }).listen(PORT, () => {
  console.log(`API listening on http://localhost:${PORT}`);
});
