import express from 'express';
import { authRoutes, requireAuth } from './auth.js';
import { eventRoutes } from './events.js';
import { bookingRoutes } from './bookings.js';

/** Builds the Express app around an open database. Kept free of I/O so tests can start it on any port. */
export function createApp({ db, jwtSecret }) {
  const app = express();
  app.use(express.json());

  app.use('/api/auth', authRoutes(db, jwtSecret));
  app.use(['/api/events', '/api/bookings'], requireAuth(jwtSecret));
  app.use('/api/events', eventRoutes(db));
  app.use('/api', bookingRoutes(db));

  app.use((req, res) => res.status(404).json({ error: 'Not found' }));

  // Errors with a 4xx status are the client's fault and safe to show; anything else is hidden.
  app.use((err, req, res, next) => {
    const status = err.status >= 400 && err.status < 500 ? err.status : 500;
    if (status === 500) console.error(err);
    res.status(status).json({ error: status === 500 ? 'Internal server error' : err.message });
  });

  return app;
}
