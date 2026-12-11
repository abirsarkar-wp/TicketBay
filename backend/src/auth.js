import { Router } from 'express';
import jwt from 'jsonwebtoken';
import { randomBytes, scrypt, timingSafeEqual } from 'node:crypto';
import { promisify } from 'node:util';
import { HttpError, isNonEmptyString } from './errors.js';

const EMAIL_PATTERN = /^[^\s@]+@[^\s@]+\.[^\s@]+$/;
const MIN_PASSWORD_LENGTH = 6;
export const MAX_FAILED_LOGINS = 10;
const LOGIN_WINDOW_MS = 15 * 60 * 1000;

// Async scrypt runs on the thread pool; the sync version froze every other request for ~50 ms per login.
const scryptAsync = promisify(scrypt);

async function hashPassword(password) {
  const salt = randomBytes(16).toString('hex');
  return `${salt}:${(await scryptAsync(password, salt, 64)).toString('hex')}`;
}

async function verifyPassword(password, stored) {
  const [salt, hash] = stored.split(':');
  return timingSafeEqual(Buffer.from(hash, 'hex'), await scryptAsync(password, salt, 64));
}

const publicUser = ({ id, name, email, role }) => ({ id, name, email, role });

// shortcut: the role lives in the token, so a demoted admin keeps admin rights until it expires (1 day); look the user up per request if roles start changing often.
const signToken = (user, secret) => jwt.sign(publicUser(user), secret, { expiresIn: '1d' });

/** POST /register and POST /login. */
export function authRoutes(db, secret) {
  const router = Router();
  const findByEmail = (email) => db.prepare('SELECT * FROM users WHERE email = ?').get(email);

  // Failed logins per address and email, so passwords cannot be guessed at full speed.
  // Keyed by address too, so a stranger cannot lock a real user out of their own account.
  // shortcut: counts live in memory, so they reset on restart and are not shared between servers; move them to the database or Redis when running more than one process.
  const failedLogins = new Map();

  router.post('/register', async (req, res) => {
    const { name, email, password } = req.body ?? {};
    if (!isNonEmptyString(name)) throw new HttpError(400, 'Name is required');
    if (typeof email !== 'string' || !EMAIL_PATTERN.test(email.trim())) {
      throw new HttpError(400, 'A valid email is required');
    }
    if (typeof password !== 'string' || password.length < MIN_PASSWORD_LENGTH) {
      throw new HttpError(400, `Password must be at least ${MIN_PASSWORD_LENGTH} characters`);
    }

    const normalizedEmail = email.trim().toLowerCase();
    const passwordHash = await hashPassword(password);
    // Check and insert with no await in between, so two sign-ups with one email cannot both pass the check.
    if (findByEmail(normalizedEmail)) throw new HttpError(409, 'Email is already registered');

    const { lastInsertRowid } = db
      .prepare('INSERT INTO users (name, email, passwordHash) VALUES (?, ?, ?)')
      .run(name.trim(), normalizedEmail, passwordHash);
    const user = { id: Number(lastInsertRowid), name: name.trim(), email: normalizedEmail, role: 'user' };
    res.status(201).json({ token: signToken(user, secret), user });
  });

  router.post('/login', async (req, res) => {
    const { email, password } = req.body ?? {};
    const user = typeof email === 'string' && findByEmail(email.trim().toLowerCase());
    // Same message for unknown email and wrong password, so the API does not reveal which emails exist.
    if (!user) throw new HttpError(401, 'Invalid email or password');

    // Only real accounts are counted: made-up emails have nothing to guess, and counting them would let a flood fill memory.
    const key = `${req.ip}|${user.id}`;
    const now = Date.now();
    let failures = failedLogins.get(key);
    if (!failures || failures.resetAt <= now) {
      if (failedLogins.size > 10_000) {
        for (const [k, v] of failedLogins) if (v.resetAt <= now) failedLogins.delete(k);
      }
      failures = { count: 0, resetAt: now + LOGIN_WINDOW_MS };
      failedLogins.set(key, failures);
    }
    if (failures.count >= MAX_FAILED_LOGINS) {
      res.set('Retry-After', String(Math.ceil((failures.resetAt - now) / 1000)));
      throw new HttpError(429, 'Too many failed logins. Try again in 15 minutes.');
    }
    // Counted as failed before the slow password check: requests sent at the same moment must not all read the old count.
    failures.count++;

    if (typeof password !== 'string' || !(await verifyPassword(password, user.passwordHash))) {
      throw new HttpError(401, 'Invalid email or password');
    }
    failedLogins.delete(key);
    res.json({ token: signToken(user, secret), user: publicUser(user) });
  });

  return router;
}

/** Middleware: requires a valid Bearer token and puts its payload on `req.user`. */
export function requireAuth(secret) {
  return (req, res, next) => {
    const header = req.get('Authorization') ?? '';
    if (!header.startsWith('Bearer ')) throw new HttpError(401, 'Authentication required');
    try {
      req.user = jwt.verify(header.slice('Bearer '.length), secret, { algorithms: ['HS256'] });
    } catch {
      throw new HttpError(401, 'Invalid or expired token');
    }
    next();
  };
}

/** Middleware: lets only admins through. Use after requireAuth. */
export function requireAdmin(req, res, next) {
  if (req.user.role !== 'admin') throw new HttpError(403, 'Admin access required');
  next();
}

/** Returns why the secrets are unsafe to start with, or null. Placeholders from .env.example are public, so a token signed with one can be forged. */
export function unsafeSecrets({ JWT_SECRET, ADMIN_PASSWORD }) {
  if (!JWT_SECRET || JWT_SECRET.length < 32 || JWT_SECRET.startsWith('change-me')) {
    return 'JWT_SECRET must be your own random string of at least 32 characters (not the .env.example value).';
  }
  if (ADMIN_PASSWORD && (ADMIN_PASSWORD.length < MIN_PASSWORD_LENGTH || ADMIN_PASSWORD.startsWith('change-me'))) {
    return `ADMIN_PASSWORD must be your own password of at least ${MIN_PASSWORD_LENGTH} characters (not the .env.example value).`;
  }
  return null;
}

/** Creates the admin account, or promotes an existing user and resets their password. Used at server start. */
export async function ensureAdmin(db, email, password) {
  const passwordHash = await hashPassword(password);
  db.prepare(`
    INSERT INTO users (name, email, passwordHash, role) VALUES ('Admin', ?, ?, 'admin')
    ON CONFLICT (email) DO UPDATE SET role = 'admin', passwordHash = excluded.passwordHash
  `).run(email.trim().toLowerCase(), passwordHash);
}
