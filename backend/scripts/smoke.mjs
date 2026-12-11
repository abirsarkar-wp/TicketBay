// Checks the main flows against a running copy of the app. Usage: node scripts/smoke.mjs <base-url> [file with ADMIN_EMAIL= and ADMIN_PASSWORD=]
import { readFileSync } from 'node:fs';
const base = process.argv[2];
const vars = process.argv[3] ? Object.fromEntries(readFileSync(process.argv[3], 'utf8').trim().split('\n').map((l) => l.split(/=(.*)/s))) : {};
const ok = (cond, label, extra = '') => { console.log(`${cond ? 'PASS' : 'FAIL'} ${label} ${extra}`); if (!cond) process.exitCode = 1; };
async function api(method, path, { token, body, headers = {} } = {}) {
  const t0 = Date.now();
  const res = await fetch(base + path, { method, headers: { ...(body ? { 'content-type': 'application/json' } : {}), ...(token ? { authorization: `Bearer ${token}` } : {}), ...headers }, body: body && JSON.stringify(body) });
  const text = await res.text();
  let json; try { json = JSON.parse(text); } catch { json = text.slice(0, 120); }
  return { status: res.status, body: json, ms: Date.now() - t0, type: res.headers.get('content-type') };
}
for (let i = 0; i < 60; i++) { try { await fetch(base); break; } catch { await new Promise((r) => setTimeout(r, 1000)); } }

const home = await api('GET', '/');
ok(home.status === 200 && String(home.body).includes('<'), 'frontend served', home.type);
const deep = await api('GET', '/some/app/page');
ok(deep.status === 200 && String(deep.type).includes('html'), 'unknown page falls back to the app');
const email = `smoke-${Date.now()}@example.test`;
const reg = await api('POST', '/api/auth/register', { body: { name: 'Smoke', email, password: 'smoke-password-123' } });
ok(reg.status === 201, 'register', `${reg.status} ${reg.ms}ms ${JSON.stringify(reg.body).slice(0, 80)}`);
const login = await api('POST', '/api/auth/login', { body: { email, password: 'smoke-password-123' } });
ok(login.status === 200, 'login', `${login.ms}ms`);
const token = login.body.token;
const events = await api('GET', '/api/events', { token });
ok(events.status === 200 && events.body.length > 0, 'events listed', `${events.body.length} events`);
const ev = events.body.find((e) => e.seats >= 3);
const book = await api('POST', `/api/events/${ev.id}/book`, { token, body: { tickets: 2 } });
ok(book.status === 201, 'book 2 tickets', JSON.stringify(book.body).slice(0, 100));
const after = (await api('GET', '/api/events', { token })).body.find((e) => e.id === ev.id);
ok(after.seats === ev.seats - 2, 'seats went down by 2', `${ev.seats} -> ${after.seats}`);
const mine = await api('GET', '/api/bookings/me', { token });
ok(mine.body.length === 1, 'my bookings shows it');
const cancel = await api('POST', `/api/bookings/${book.body.id}/cancel`, { token });
ok(cancel.status === 200, 'cancel booking', cancel.status);
const back = (await api('GET', '/api/events', { token })).body.find((e) => e.id === ev.id);
ok(back.seats === ev.seats, 'seats returned');
const tooMany = await api('POST', `/api/events/${ev.id}/book`, { token, body: { tickets: ev.seats + 1 } });
ok(tooMany.status === 400 || tooMany.status === 409, 'overbooking refused', tooMany.status);
ok((await api('POST', '/api/events', { token, body: {} })).status === 403, 'non-admin cannot create events');
if (vars.ADMIN_PASSWORD) {
  const admin = await api('POST', '/api/auth/login', { body: { email: vars.ADMIN_EMAIL, password: vars.ADMIN_PASSWORD } });
  ok(admin.status === 200 && admin.body.user.role === 'admin', 'admin login');
  const a = admin.body.token;
  const created = await api('POST', '/api/events', { token: a, body: { code: `SMOKE-${Date.now() % 100000}`, name: 'Smoke Test', venue: 'Nowhere', category: 'concert', startsAt: new Date(Date.now() + 864e5 * 9).toISOString(), price: 10, seats: 5 } });
  ok(created.status === 201, 'admin creates event', JSON.stringify(created.body).slice(0, 80));
  await api('POST', `/api/events/${created.body.id}/book`, { token, body: { tickets: 1 } });
  const cx = await api('POST', `/api/events/${created.body.id}/cancel`, { token: a });
  ok(cx.status === 200 && cx.body.cancelledBookings === 1, 'admin cancels event and its booking (transaction)', JSON.stringify(cx.body).slice(0, 60));
  const del = await api('DELETE', `/api/events/${created.body.id}`, { token: a });
  ok(del.status === 409, 'delete refused once booked', del.status);
}
// Ten wrong passwords from one address lock that address out of the account for 15 minutes.
let last;
for (let i = 0; i < 11; i++) last = await api('POST', '/api/auth/login', { body: { email, password: 'wrong-password-xyz' } });
ok(last.status === 429, '11th wrong guess is limited', last.status);
console.log('login timings (ms):', reg.ms, login.ms);
