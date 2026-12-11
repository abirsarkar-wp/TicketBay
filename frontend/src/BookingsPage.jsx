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
        <h1 className="text-2xl font-black text-neutral-900">My bookings</h1>
        <p className="text-sm text-neutral-600">Cancel any time before the event starts.</p>
      </div>

      {bookings === null ? (
        <p className="py-16 text-center text-neutral-500">Loading bookings…</p>
      ) : bookings.length === 0 ? (
        <div className="rounded-lg border-2 border-dashed border-neutral-300 py-16 text-center text-neutral-600">
          You have no bookings yet.
        </div>
      ) : (
        <ul className="grid gap-4 lg:grid-cols-2">
          {bookings.map((b) => {
            const cancelled = b.status === 'cancelled';
            const canCancel = !cancelled && !hasStarted(b);
            return (
              <li key={b.id} className="flex overflow-hidden rounded-lg bg-white shadow-sm ring-1 ring-neutral-200">
                <Poster
                  event={{ name: b.eventName, category: b.category, posterUrl: b.posterUrl }}
                  showName={false}
                  className={`aspect-[2/3] w-24 shrink-0 ${cancelled ? 'grayscale' : ''}`}
                />
                <div className="flex min-w-0 flex-1 flex-col gap-1 p-4">
                  <div className="flex items-start justify-between gap-2">
                    <h2 className="truncate text-lg font-bold text-neutral-900">{b.eventName}</h2>
                    <span
                      className={`shrink-0 rounded px-2 py-0.5 text-xs font-black uppercase ${
                        cancelled ? 'bg-neutral-200 text-neutral-700' : 'bg-emerald-700 text-white'
                      }`}
                    >
                      {b.status}
                    </span>
                  </div>
                  <p className="text-sm font-semibold text-neutral-800">{formatDate(b.startsAt)}</p>
                  <p className="truncate text-sm text-neutral-600">{b.venue}</p>
                  <div className="mt-auto flex items-end justify-between gap-2 border-t border-dashed border-neutral-300 pt-2">
                    <p className="text-sm text-neutral-700">
                      <strong className="text-lg text-neutral-900">{formatPrice(b.totalPrice)}</strong>
                      {' '}· {b.tickets} ticket{b.tickets > 1 ? 's' : ''}
                      <span className="block text-xs text-neutral-500">Booking #{b.id} · {formatDate(b.bookedAt)}</span>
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
