import { useState } from 'react';
import { formatDate, formatPrice, hasStarted } from './api.js';

// Full class names so Tailwind can find them in the source.
const CATEGORY_STYLES = {
  concert: { band: 'from-fuchsia-500 to-pink-500', chip: 'bg-fuchsia-100 text-fuchsia-700', icon: '🎸' },
  conference: { band: 'from-sky-500 to-cyan-500', chip: 'bg-sky-100 text-sky-700', icon: '🎤' },
  sports: { band: 'from-emerald-500 to-lime-500', chip: 'bg-emerald-100 text-emerald-700', icon: '🏟️' },
  theatre: { band: 'from-amber-500 to-orange-500', chip: 'bg-amber-100 text-amber-700', icon: '🎭' },
};

/** One event: details, ticket picker with Book button, and admin actions. */
export default function EventCard({ event, isAdmin, onBook, onAddSeats, onEdit, onDelete }) {
  const [tickets, setTickets] = useState(1);
  const [seatsToAdd, setSeatsToAdd] = useState(10);
  const [busy, setBusy] = useState(false);
  const style = CATEGORY_STYLES[event.category] ?? CATEGORY_STYLES.concert;
  const started = hasStarted(event);
  const soldOut = event.seats === 0;
  const canBook = !started && !soldOut;
  const ticketsValid = Number.isInteger(tickets) && tickets >= 1 && tickets <= event.seats;

  const act = async (fn) => { setBusy(true); await fn(); setBusy(false); };

  return (
    <article className="flex flex-col overflow-hidden rounded-2xl border border-slate-200 bg-white shadow-sm transition hover:-translate-y-0.5 hover:shadow-lg">
      <div className={`flex h-20 items-center justify-between bg-gradient-to-r ${style.band} px-5`}>
        <span className="text-4xl" aria-hidden="true">{style.icon}</span>
        {started ? (
          <span className="rounded-full bg-slate-900/70 px-3 py-1 text-xs font-bold text-white">STARTED</span>
        ) : soldOut ? (
          <span className="rounded-full bg-rose-600 px-3 py-1 text-xs font-bold text-white">SOLD OUT</span>
        ) : null}
      </div>

      <div className="flex flex-1 flex-col gap-3 p-5">
        <div className="flex items-center gap-2 text-xs">
          <span className={`rounded-full px-2 py-0.5 font-semibold capitalize ${style.chip}`}>{event.category}</span>
          <span className="font-mono text-slate-400">{event.code}</span>
        </div>
        <h2 className="text-lg leading-tight font-bold text-slate-900">{event.name}</h2>
        <dl className="space-y-1 text-sm text-slate-600">
          <div><dt className="sr-only">Venue</dt><dd>📍 {event.venue}</dd></div>
          <div><dt className="sr-only">Date</dt><dd>🗓️ {formatDate(event.startsAt)}</dd></div>
          <div>
            <dt className="sr-only">Seats available</dt>
            <dd className={event.seats < 10 && !soldOut ? 'font-semibold text-amber-600' : ''}>
              💺 {event.seats} seat{event.seats === 1 ? '' : 's'} left
            </dd>
          </div>
        </dl>

        <div className="mt-auto flex items-center justify-between border-t border-slate-100 pt-4">
          <span className="text-xl font-black text-indigo-700">{formatPrice(event.price)}</span>
          <div className="flex items-center gap-2">
            <label className="sr-only" htmlFor={`tickets-${event.id}`}>Number of tickets for {event.name}</label>
            <input
              id={`tickets-${event.id}`}
              type="number"
              min="1"
              max={event.seats}
              step="1"
              value={Number.isNaN(tickets) ? '' : tickets}
              onChange={(e) => setTickets(e.target.valueAsNumber)}
              disabled={!canBook}
              className="input w-16 text-center"
            />
            <button
              className="btn-primary"
              disabled={!canBook || !ticketsValid || busy}
              onClick={() => act(async () => { if (await onBook(tickets)) setTickets(1); })}
              title={started ? 'This event has already started' : soldOut ? 'Sold out' : undefined}
            >
              Book
            </button>
          </div>
        </div>
        {canBook && tickets > 1 && ticketsValid && (
          <p className="-mt-1 text-right text-xs text-slate-500">Total {formatPrice(Math.round(event.price * tickets * 100) / 100)}</p>
        )}

        {isAdmin && (
          <div className="flex flex-wrap items-center gap-2 rounded-xl bg-slate-50 p-3">
            <button className="btn-ghost px-3 py-1.5" onClick={onEdit}>Edit</button>
            <button className="btn-danger px-3 py-1.5" onClick={onDelete}>Delete</button>
            <div className="ml-auto flex items-center gap-1">
              <label className="sr-only" htmlFor={`seats-${event.id}`}>Seats to add to {event.name}</label>
              <input
                id={`seats-${event.id}`}
                type="number"
                min="1"
                step="1"
                value={Number.isNaN(seatsToAdd) ? '' : seatsToAdd}
                onChange={(e) => setSeatsToAdd(e.target.valueAsNumber)}
                className="input w-16 px-2 py-1.5 text-center"
              />
              <button
                className="btn-ghost px-3 py-1.5"
                disabled={!Number.isInteger(seatsToAdd) || seatsToAdd < 1 || busy}
                onClick={() => act(() => onAddSeats(seatsToAdd))}
              >
                + Seats
              </button>
            </div>
          </div>
        )}
      </div>
    </article>
  );
}
