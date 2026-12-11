import { openDb } from './db.js';
import { createApp } from './app.js';
import { ensureAdmin, unsafeSecrets } from './auth.js';

const { JWT_SECRET, DB_PATH = 'events.db', PORT = 4000, ADMIN_EMAIL, ADMIN_PASSWORD } = process.env;

const problem = unsafeSecrets(process.env);
if (problem) {
  console.error(`${problem} Edit backend/.env and start again.`);
  process.exit(1);
}

const db = openDb(DB_PATH);
if (ADMIN_EMAIL && ADMIN_PASSWORD) await ensureAdmin(db, ADMIN_EMAIL, ADMIN_PASSWORD);

createApp({ db, jwtSecret: JWT_SECRET }).listen(PORT, () => {
  console.log(`API listening on http://localhost:${PORT}`);
});
