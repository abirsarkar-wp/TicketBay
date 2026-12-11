import { describe, it, beforeEach, afterEach } from 'node:test';
import assert from 'node:assert/strict';
import jwt from 'jsonwebtoken';
import { startServer } from './helpers.js';
import { ensureAdmin, MAX_FAILED_LOGINS, unsafeSecrets } from '../src/auth.js';

describe('Auth', () => {
  let ctx;
  beforeEach(async () => { ctx = await startServer(); });
  afterEach(() => ctx.close());

  const register = (body) => ctx.api('POST', '/api/auth/register', { body });
  const login = (body) => ctx.api('POST', '/api/auth/login', { body });
  const validUser = { name: 'Asha', email: 'asha@example.com', password: 'secret123' };

  describe('POST /api/auth/register', () => {
    it('creates a user with the "user" role and returns a token', async () => {
      const res = await register(validUser);

      assert.equal(res.status, 201);
      assert.deepEqual(res.body.user, { id: 1, name: 'Asha', email: 'asha@example.com', role: 'user' });
      assert.equal(jwt.verify(res.body.token, 'test-secret').id, 1);
    });

    it('never returns or stores the plain password', async () => {
      const res = await register(validUser);
      const row = ctx.db.prepare('SELECT passwordHash FROM users').get();

      assert.equal(JSON.stringify(res.body).includes('secret123'), false);
      assert.notEqual(row.passwordHash, 'secret123');
    });

    it('treats emails case-insensitively and rejects duplicates with 409', async () => {
      await register(validUser);
      const res = await register({ ...validUser, email: 'ASHA@example.com' });

      assert.equal(res.status, 409);
      assert.match(res.body.error, /already registered/i);
    });

    it('ignores a role sent by the client', async () => {
      const res = await register({ ...validUser, role: 'admin' });
      assert.equal(res.body.user.role, 'user');
    });

    for (const [field, value, message] of [
      ['name', '', /name/i],
      ['email', 'not-an-email', /email/i],
      ['password', '123', /password/i],
    ]) {
      it(`rejects an invalid ${field} with 400`, async () => {
        const res = await register({ ...validUser, [field]: value });
        assert.equal(res.status, 400);
        assert.match(res.body.error, message);
      });
    }

    it('rejects a missing body with 400', async () => {
      const res = await ctx.api('POST', '/api/auth/register');
      assert.equal(res.status, 400);
    });
  });

  describe('POST /api/auth/login', () => {
    beforeEach(() => register(validUser));

    it('returns a token and the user for correct credentials', async () => {
      const res = await login({ email: 'Asha@Example.com', password: 'secret123' });

      assert.equal(res.status, 200);
      assert.equal(res.body.user.email, 'asha@example.com');
      assert.equal(jwt.verify(res.body.token, 'test-secret').role, 'user');
    });

    it('rejects a wrong password with 401', async () => {
      const res = await login({ email: 'asha@example.com', password: 'wrong-password' });
      assert.equal(res.status, 401);
      assert.match(res.body.error, /invalid email or password/i);
    });

    it('rejects an unknown email with the same 401 message', async () => {
      const res = await login({ email: 'nobody@example.com', password: 'secret123' });
      assert.equal(res.status, 401);
      assert.match(res.body.error, /invalid email or password/i);
    });

    it('blocks an email with 429 after too many wrong passwords, even with the right one', async () => {
      for (let i = 0; i < MAX_FAILED_LOGINS; i++) await login({ email: 'asha@example.com', password: 'wrong-password' });
      const res = await login(validUser);
      const other = await login({ email: 'nobody@example.com', password: 'secret123' });

      assert.equal(res.status, 429);
      assert.equal(other.status, 401); // other emails are not affected
    });

    it('never blocks logins with unknown emails, so they keep no record in memory', async () => {
      const statuses = [];
      for (let i = 0; i < MAX_FAILED_LOGINS + 5; i++) statuses.push((await login({ email: 'nobody@example.com', password: 'x' })).status);
      assert.deepEqual([...new Set(statuses)], [401]);
    });

    it('also blocks wrong passwords sent all at once', async () => {
      const wave = await Promise.all(Array.from({ length: 30 }, () => login({ email: 'asha@example.com', password: 'wrong-password' })));
      const res = await login(validUser);

      assert.equal(wave.filter((r) => r.status === 401).length, MAX_FAILED_LOGINS);
      assert.equal(res.status, 429);
    });

    it('forgets earlier wrong passwords after a successful login', async () => {
      for (let i = 0; i < MAX_FAILED_LOGINS - 1; i++) await login({ email: 'asha@example.com', password: 'wrong-password' });
      await login(validUser);
      await login({ email: 'asha@example.com', password: 'wrong-password' });
      const res = await login(validUser);
      assert.equal(res.status, 200);
    });
  });

  describe('protected endpoints', () => {
    it('reject requests without a token with 401', async () => {
      const res = await ctx.api('GET', '/api/events');
      assert.equal(res.status, 401);
    });

    it('reject a forged token with 401', async () => {
      const forged = jwt.sign({ id: 1, role: 'admin' }, 'wrong-secret');
      const res = await ctx.api('GET', '/api/events', { token: forged });
      assert.equal(res.status, 401);
    });

    it('reject an expired token with 401', async () => {
      const expired = jwt.sign({ id: 1, role: 'user' }, 'test-secret', { expiresIn: -10 });
      const res = await ctx.api('GET', '/api/events', { token: expired });
      assert.equal(res.status, 401);
    });
  });

  describe('ensureAdmin', () => {
    it('creates an admin account that can log in', async () => {
      await ensureAdmin(ctx.db, 'boss@example.com', 'admin-pass');
      const res = await login({ email: 'boss@example.com', password: 'admin-pass' });
      assert.equal(res.body.user.role, 'admin');
    });

    it('promotes an existing user and resets their password', async () => {
      await register(validUser);
      await ensureAdmin(ctx.db, 'asha@example.com', 'new-pass');
      const res = await login({ email: 'asha@example.com', password: 'new-pass' });
      assert.equal(res.body.user.role, 'admin');
    });
  });
});

describe('startup secret check', () => {
  const strong = 'x'.repeat(32);
  it('rejects a missing, short or example JWT_SECRET', () => {
    for (const JWT_SECRET of [undefined, 'short', 'change-me-to-a-long-random-string-padding-padding']) {
      assert.match(unsafeSecrets({ JWT_SECRET }), /JWT_SECRET/);
    }
  });
  it('rejects the example admin password, or one shorter than users may pick', () => {
    for (const ADMIN_PASSWORD of ['change-me', 'abc']) {
      assert.match(unsafeSecrets({ JWT_SECRET: strong, ADMIN_PASSWORD }), /ADMIN_PASSWORD/);
    }
  });
  it('accepts your own values, and no admin password at all', () => {
    assert.equal(unsafeSecrets({ JWT_SECRET: strong, ADMIN_PASSWORD: 'my-own-pass' }), null);
    assert.equal(unsafeSecrets({ JWT_SECRET: strong }), null);
  });
});

describe('simultaneous sign-ups with one email', () => {
  it('creates one account and answers the other with 409, not 500', async () => {
    const ctx = await startServer();
    const body = { name: 'Asha', email: 'twin@example.com', password: 'secret1' };
    const results = await Promise.all([ctx.api('POST', '/api/auth/register', { body }), ctx.api('POST', '/api/auth/register', { body })]);
    ctx.close();
    assert.deepEqual(results.map((r) => r.status).sort(), [201, 409]);
  });
});
