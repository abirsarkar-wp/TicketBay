import { once } from 'node:events';
import { openDb } from '../src/db.js';
import { createApp } from '../src/app.js';

/** Starts the API on a random port over a fresh SQLite database (in memory, so every test starts clean). */
export async function startServer() {
  const db = openDb(':memory:');
  const server = createApp({ db, jwtSecret: 'test-secret' }).listen(0);
  await once(server, 'listening');
  const base = `http://127.0.0.1:${server.address().port}`;

  async function api(method, path, { token, body } = {}) {
    const headers = {};
    if (body !== undefined) headers['Content-Type'] = 'application/json';
    if (token) headers.Authorization = `Bearer ${token}`;
    const res = await fetch(base + path, {
      method,
      headers,
      body: body === undefined ? undefined : JSON.stringify(body),
    });
    return { status: res.status, body: res.status === 204 ? null : await res.json() };
  }

  function close() {
    server.closeAllConnections();
    server.close();
  }

  return { db, api, close };
}

/** Registers a user and returns their token. */
export async function registerUser(api, email = 'user@test.com') {
  const res = await api('POST', '/api/auth/register', {
    body: { name: 'Test User', email, password: 'secret123' },
  });
  return res.body.token;
}

/** Registers a user, promotes them to admin in the database, and returns a token that carries the admin role. */
export async function adminToken({ api, db }) {
  await registerUser(api, 'admin@test.com');
  db.prepare("UPDATE users SET role = 'admin' WHERE email = ?").run('admin@test.com');
  const res = await api('POST', '/api/auth/login', {
    body: { email: 'admin@test.com', password: 'secret123' },
  });
  return res.body.token;
}

const DAY_MS = 24 * 60 * 60 * 1000;
export const daysFromNow = (days) => new Date(Date.now() + days * DAY_MS).toISOString();

export const sampleEvent = (overrides = {}) => ({
  code: 'ROCK-2027',
  name: 'Rock Night',
  venue: 'City Arena',
  category: 'concert',
  startsAt: daysFromNow(30),
  price: 49.99,
  seats: 100,
  posterUrl: 'https://images.example.com/rock-night.jpg',
  gallery: ['https://images.example.com/rock-crowd.jpg', 'https://videos.example.com/rock-stage.mp4'],
  ...overrides,
});
