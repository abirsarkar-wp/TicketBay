import { useEffect, useRef, useState } from 'react';
import { formatDate, formatPrice, totalPrice } from './api.js';
import Poster from './Poster.jsx';

/** Checkout step: pick how many tickets, see the total, confirm. */
export default function BookingDialog({ event, onClose, onConfirm }) {
  const dialog = useRef(null);
  const [tickets, setTickets] = useState(1);
  const [busy, setBusy] = useState(false);
  const valid = Number.isInteger(tickets) && tickets >= 1 && tickets <= event.seats;

  useEffect(() => { dialog.current.showModal(); }, []);

  async function confirm(e) {
    e.preventDefault();
    setBusy(true);
    const booked = await onConfirm(tickets);
    setBusy(false);
    if (booked) dialog.current.close();
  }

  return (
    <dialog
      ref={dialog}
      onClose={onClose}
      aria-labelledby="booking-title"
      className="m-auto w-full max-w-lg overflow-y-auto rounded-lg bg-white p-0 shadow-2xl max-sm:mb-0 max-sm:max-w-none max-sm:rounded-b-none"
    >
      <form onSubmit={confirm}>
        <div className="flex gap-4 p-5">
          <Poster event={event} className="aspect-[2/3] w-20 shrink-0 rounded-md sm:w-28" />
          <div className="min-w-0">
            <h2 id="booking-title" className="text-xl leading-tight font-black text-neutral-900">{event.name}</h2>
            <p className="mt-1 text-sm font-semibold text-neutral-800">{formatDate(event.startsAt)}</p>
            <p className="text-sm text-neutral-600">{event.venue}</p>
            <p className="mt-2 text-sm text-neutral-600">
              {formatPrice(event.price)} per ticket · <strong className="text-neutral-900">{event.seats} seats left</strong>
            </p>
          </div>
        </div>

        <div className="flex items-center justify-between border-t border-neutral-200 px-5 py-4">
          <label htmlFor="ticket-count" className="font-bold text-neutral-900">Tickets</label>
          <div className="flex items-center gap-2">
            <button type="button" className="btn-ghost w-11 p-0 text-xl" aria-label="One ticket fewer"
              disabled={tickets <= 1} onClick={() => setTickets((t) => t - 1)}>−</button>
            <input
              id="ticket-count"
              type="number"
              min="1"
              max={event.seats}
              step="1"
              value={Number.isNaN(tickets) ? '' : tickets}
              onChange={(e) => setTickets(e.target.valueAsNumber)}
              className="input w-16 text-center text-base font-bold"
            />
            <button type="button" className="btn-ghost w-11 p-0 text-xl" aria-label="One ticket more"
              disabled={tickets >= event.seats} onClick={() => setTickets((t) => t + 1)}>+</button>
          </div>
        </div>
        {!valid && (
          <p role="alert" className="px-5 pb-2 text-sm font-medium text-rose-700">
            Choose between 1 and {event.seats} tickets.
          </p>
        )}

        <div className="flex flex-wrap items-center justify-between gap-3 bg-neutral-100 px-5 py-4 pb-[max(1rem,env(safe-area-inset-bottom))]">
          <div>
            <p className="text-xs font-bold text-neutral-600 uppercase">Total</p>
            <p className="text-2xl font-black text-neutral-900">{valid ? formatPrice(totalPrice(event.price, tickets)) : '—'}</p>
          </div>
          <div className="flex gap-2 max-sm:w-full">
            <button type="button" className="btn-ghost max-sm:flex-1" onClick={() => dialog.current.close()}>Cancel</button>
            <button className="btn-primary px-6 max-sm:flex-[2]" disabled={!valid || busy}>{busy ? 'Booking…' : 'Confirm booking'}</button>
          </div>
        </div>
      </form>
    </dialog>
  );
}
