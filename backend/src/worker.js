// Cloudflare entry point. The frontend is served as static files; /api goes to one Durable Object, a single
// always-on instance with its own SQLite database, so the synchronous code and transactions work as they do locally.
import { DurableObject } from 'cloudflare:workers';
import { handleAsNodeRequest } from 'cloudflare:node';
import { createSchema } from './db.js';
import { createApp } from './app.js';
import { ensureAdmin, unsafeSecrets } from './auth.js';
import { seed } from './seed.js';

/** node:sqlite also takes one object of :named values; Cloudflare's SQL only takes ? values in order. */
function positional(query, args) {
  if (args.length !== 1 || typeof args[0] !== 'object' || args[0] === null) return [query, ...args];
  const names = [];
  return [query.replace(/:(\w+)/g, (_, name) => { names.push(name); return '?'; }), ...names.map((name) => args[0][name])];
}

/** Gives the Durable Object's SQL storage the parts of node:sqlite's DatabaseSync this app uses. */
function asDatabaseSync(storage) {
  const { sql } = storage;
  return {
    exec: (query) => { sql.exec(query); },
    prepare: (query) => ({
      all: (...args) => sql.exec(...positional(query, args)).toArray(),
      get: (...args) => sql.exec(...positional(query, args)).toArray()[0],
      run: (...args) => {
        sql.exec(...positional(query, args)).toArray();
        return sql.exec('SELECT changes() AS changes, last_insert_rowid() AS lastInsertRowid').one();
      },
    }),
    transactionSync: (fn) => storage.transactionSync(fn),
  };
}

export class Api extends DurableObject {
  constructor(ctx, env) {
    super(ctx, env);
    this.ready = ctx.blockConcurrencyWhile(async () => {
      this.problem = unsafeSecrets(env);
      if (this.problem) return;
      const db = createSchema(asDatabaseSync(ctx.storage));
      // Checked before the admin is created: only a brand-new database gets the demo events. An admin who deleted
      // every event must not see them come back when Cloudflare restarts this instance.
      const fresh = !db.prepare('SELECT 1 FROM users').get();
      if (env.ADMIN_EMAIL && env.ADMIN_PASSWORD) await ensureAdmin(db, env.ADMIN_EMAIL, env.ADMIN_PASSWORD);
      if (fresh) seed(db);
      const app = createApp({ db, jwtSecret: env.JWT_SECRET });
      app.set('trust proxy', 1); // req.ip comes from the X-Forwarded-For header the Worker below sets
      await new Promise((resolve) => { this.server = app.listen(0, resolve); });
    });
  }

  async fetch(request) {
    await this.ready;
    if (this.problem) return Response.json({ error: `Server not configured: ${this.problem}` }, { status: 503 });
    return handleAsNodeRequest(this.server.address().port, request);
  }
}

export default {
  fetch(request, env) {
    // Cloudflare sets CF-Connecting-IP to the visitor's address; overwriting X-Forwarded-For means a client cannot fake it.
    const headers = new Headers(request.headers);
    headers.set('X-Forwarded-For', request.headers.get('CF-Connecting-IP') ?? '127.0.0.1');
    return env.API.get(env.API.idFromName('main')).fetch(new Request(request, { headers }));
  },
};
