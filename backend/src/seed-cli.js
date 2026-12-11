// `npm run seed`: adds the demo events to the local database. Kept out of seed.js so the Cloudflare bundle never runs it.
import { openDb } from './db.js';
import { seed } from './seed.js';

const { DB_PATH = 'events.db' } = process.env;
console.log(`Added ${seed(openDb(DB_PATH))} demo events to ${DB_PATH}.`);
