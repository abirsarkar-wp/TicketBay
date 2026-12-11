import { useEffect, useState } from 'react';
import { api, formatDate, formatPrice, hasStarted } from './api.js';
import Poster from './Poster.jsx';

/** The logged-in user's bookings as tickets, with Cancel on the ones that can still be cancelled. */
export default function BookingsPage({ notify }) {
  const [bookings, setBookings] = useState(null);

  const load = () => api('/bookings/me').then(setBookings, (err) => { notify(err.message, 'error'); setBookings([]); });
  useEffect(() => { load(); }, []); // eslint-disable-line react-hooks/exhaustive-deps

  async function cancel(booking) {
    if (!confirm(`Cancel your ${booking.tickets} ticket(s) for ${booking.eventName}?`)) return;
    try {
      await api(`/bookings/${booking.id}/cancel`, { method: 'POST' });
      notify('Booking cancelled — your seats were released');
      load();
    } catch (err) {
      notify(err.message, 'error');
    }
  }

  return (
    <div className="space-y-5">
      <div>
        <h1 className="text-2xl font-black text-white">My bookings</h1>
        <p className="text-sm text-neutral-400">Cancel any time before the event starts.</p>
      </div>

      {bookings === null ? (
        <div role="status" className="grid gap-4 lg:grid-cols-2">
          <span className="sr-only">Loading bookings…</span>
          {Array.from({ length: 4 }, (_, i) => (
            <div key={i} aria-hidden="true" className="flex h-36 overflow-hidden rounded-lg bg-neutral-900 ring-1 ring-white/10 motion-safe:animate-shimmer" style={{ animationDelay: `${i * 80}ms` }}>
              <div className="w-24 shrink-0 bg-neutral-800" />
              <div className="flex-1 space-y-2 p-4"><div className="h-3 w-1/4 rounded bg-neutral-800" /><div className="h-5 w-3/4 rounded bg-neutral-800" /><div className="h-3 w-1/2 rounded bg-neutral-800" /></div>
            </div>
          ))}
        </div>
      ) : bookings.length === 0 ? (
        <div className="rounded-lg border-2 border-dashed border-white/15 py-16 text-center text-neutral-400">
          You have no bookings yet.
        </div>
      ) : (
        <ul className="grid gap-4 lg:grid-cols-2">
          {bookings.map((b, i) => {
            const cancelled = b.status === 'cancelled';
            const canCancel = !cancelled && !hasStarted(b);
            return (
              <li key={b.id} style={{ animationDelay: `${Math.min(i, 8) * 50}ms` }} className="motion-safe:animate-rise flex overflow-hidden rounded-lg bg-neutral-900 shadow-sm ring-1 ring-white/10">
                <Poster
                  event={{ name: b.eventName, category: b.category, posterUrl: b.posterUrl }}
                  showName={false}
                  className={`aspect-[2/3] w-20 shrink-0 sm:w-24 ${cancelled ? 'grayscale' : ''}`}
                />
                <div className="flex min-w-0 flex-1 flex-col items-start gap-1 p-3 sm:p-4">
                  <span
                    className={`rounded px-2 py-0.5 text-xs font-black uppercase ${
                      cancelled ? 'bg-neutral-800 text-neutral-300' : 'bg-emerald-700 text-white'
                    }`}
                  >
                    {b.eventStatus === 'cancelled' ? 'Event cancelled' : b.status}
                  </span>
                  <h2 className="line-clamp-2 text-lg leading-snug font-bold text-white">{b.eventName}</h2>
                  <p className="text-sm font-semibold text-neutral-200">{formatDate(b.startsAt)}</p>
                  <p className="truncate text-sm text-neutral-400">{b.venue}</p>
                  <div className="mt-auto flex flex-wrap items-end justify-between gap-2 self-stretch border-t border-dashed border-white/15 pt-2">
                    <p className="text-sm text-neutral-300">
                      <strong className="text-lg text-white">{formatPrice(b.totalPrice)}</strong>
                      {' '}· {b.tickets} ticket{b.tickets > 1 ? 's' : ''}
                      <span className="block text-xs text-neutral-400">Booking #{b.id} · {formatDate(b.bookedAt)}</span>
                    </p>
                    {canCancel && <button className="btn-danger px-3 py-1.5" onClick={() => cancel(b)}>Cancel</button>}
                  </div>
                </div>
              </li>
            );
          })}
        </ul>
      )}
    </div>
  );
}
