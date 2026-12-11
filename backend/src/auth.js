import { Router } from 'express';
import jwt from 'jsonwebtoken';
import { randomBytes, scryptSync, timingSafeEqual } from 'node:crypto';
import { HttpError, isNonEmptyString } from './errors.js';

const EMAIL_PATTERN = /^[^\s@]+@[^\s@]+\.[^\s@]+$/;
const MIN_PASSWORD_LENGTH = 6;

function hashPassword(password) {
  const salt = randomBytes(16).toString('hex');
  return `${salt}:${scryptSync(password, salt, 64).toString('hex')}`;
}

function verifyPassword(password, stored) {
  const [salt, hash] = stored.split(':');
  return timingSafeEqual(Buffer.from(hash, 'hex'), scryptSync(password, salt, 64));
}

const publicUser = ({ id, name, email, role }) => ({ id, name, email, role });

// shortcut: the role lives in the token, so a demoted admin keeps admin rights until it expires (1 day); look the user up per request if roles start changing often.
const signToken = (user, secret) => jwt.sign(publicUser(user), secret, { expiresIn: '1d' });

/** POST /register and POST /login. */
export function authRoutes(db, secret) {
  const router = Router();
  const findByEmail = (email) => db.prepare('SELECT * FROM users WHERE email = ?').get(email);

  router.post('/register', (req, res) => {
    const { name, email, password } = req.body ?? {};
    if (!isNonEmptyString(name)) throw new HttpError(400, 'Name is required');
    if (typeof email !== 'string' || !EMAIL_PATTERN.test(email.trim())) {
      throw new HttpError(400, 'A valid email is required');
    }
    if (typeof password !== 'string' || password.length < MIN_PASSWORD_LENGTH) {
      throw new HttpError(400, `Password must be at least ${MIN_PASSWORD_LENGTH} characters`);
    }

    const normalizedEmail = email.trim().toLowerCase();
    if (findByEmail(normalizedEmail)) throw new HttpError(409, 'Email is already registered');

    const { lastInsertRowid } = db
      .prepare('INSERT INTO users (name, email, passwordHash) VALUES (?, ?, ?)')
      .run(name.trim(), normalizedEmail, hashPassword(password));
    const user = { id: Number(lastInsertRowid), name: name.trim(), email: normalizedEmail, role: 'user' };
    res.status(201).json({ token: signToken(user, secret), user });
  });

  router.post('/login', (req, res) => {
    const { email, password } = req.body ?? {};
    const user = typeof email === 'string' && findByEmail(email.trim().toLowerCase());
    // Same message for unknown email and wrong password, so the API does not reveal which emails exist.
    if (!user || typeof password !== 'string' || !verifyPassword(password, user.passwordHash)) {
      throw new HttpError(401, 'Invalid email or password');
    }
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

/** Creates the admin account, or promotes an existing user and resets their password. Used at server start. */
export function ensureAdmin(db, email, password) {
  db.prepare(`
    INSERT INTO users (name, email, passwordHash, role) VALUES ('Admin', ?, ?, 'admin')
    ON CONFLICT (email) DO UPDATE SET role = 'admin', passwordHash = excluded.passwordHash
  `).run(email.trim().toLowerCase(), hashPassword(password));
}
