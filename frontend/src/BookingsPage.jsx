import { useEffect, useState } from 'react';
import { api, formatDate, formatPrice, hasStarted } from './api.js';

/** The logged-in user's bookings, with Cancel on the ones that can still be cancelled. */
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
    <div className="space-y-6">
      <div>
        <h1 className="text-3xl font-black tracking-tight text-slate-900">My bookings</h1>
        <p className="text-slate-500">Cancel any time before the event starts.</p>
      </div>

      {bookings === null ? (
        <p className="py-16 text-center text-slate-400">Loading bookings…</p>
      ) : bookings.length === 0 ? (
        <div className="rounded-2xl border-2 border-dashed border-slate-200 py-16 text-center text-slate-500">
          You have no bookings yet.
        </div>
      ) : (
        <ul className="space-y-3">
          {bookings.map((b) => {
            const cancelled = b.status === 'cancelled';
            const canCancel = !cancelled && !hasStarted(b);
            return (
              <li
                key={b.id}
                className={`flex flex-wrap items-center gap-4 rounded-2xl border bg-white p-5 shadow-sm ${
                  cancelled ? 'border-slate-200 opacity-60' : 'border-indigo-100'
                }`}
              >
                <div className="min-w-0 flex-1">
                  <div className="flex items-center gap-2">
                    <h2 className="truncate text-lg font-bold text-slate-900">{b.eventName}</h2>
                    <span
                      className={`rounded-full px-2 py-0.5 text-xs font-bold uppercase ${
                        cancelled ? 'bg-slate-200 text-slate-600' : 'bg-emerald-100 text-emerald-700'
                      }`}
                    >
                      {b.status}
                    </span>
                  </div>
                  <p className="text-sm text-slate-600">📍 {b.venue} · 🗓️ {formatDate(b.startsAt)}</p>
                  <p className="text-xs text-slate-400">Booked {formatDate(b.bookedAt)} · #{b.id}</p>
                </div>
                <div className="text-right">
                  <p className="text-sm text-slate-500">{b.tickets} ticket{b.tickets > 1 ? 's' : ''}</p>
                  <p className="text-xl font-black text-indigo-700">{formatPrice(b.totalPrice)}</p>
                </div>
                {canCancel && <button className="btn-danger" onClick={() => cancel(b)}>Cancel</button>}
              </li>
            );
          })}
        </ul>
      )}
    </div>
  );
}
