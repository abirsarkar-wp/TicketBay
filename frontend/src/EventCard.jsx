import { formatPrice, formatShowtime, hasStarted } from './api.js';
import Poster, { categoryStyle } from './Poster.jsx';

/** Availability label shown over the poster, or null when there is nothing to warn about. */
export function availability(event) {
  if (hasStarted(event)) return { label: 'Started', className: 'bg-neutral-900 text-white' };
  if (event.seats === 0) return { label: 'Sold out', className: 'bg-rose-700 text-white' };
  if (event.seats < 10) return { label: `Only ${event.seats} left`, className: 'bg-amber-400 text-neutral-900' };
  return null;
}

/** Poster card for the grid: scan the poster, title, showtime and price, then Book. */
export default function EventCard({ event, isAdmin, onBook, onEdit, onDelete }) {
  const status = availability(event);
  const canBook = !hasStarted(event) && event.seats > 0;

  return (
    <article className="flex flex-col overflow-hidden rounded-lg bg-white shadow-sm ring-1 ring-neutral-200 transition hover:shadow-lg motion-reduce:transition-none">
      <div className="relative">
        <Poster event={event} className="aspect-[2/3] w-full" />
        {status && (
          <span className={`absolute top-2 right-2 rounded px-2 py-1 text-xs font-black uppercase ${status.className}`}>
            {status.label}
          </span>
        )}
      </div>

      <div className="flex flex-1 flex-col gap-0.5 p-3">
        <p className={`text-xs font-black tracking-wide uppercase ${categoryStyle(event.category).text}`}>{event.category}</p>
        <h3 className="line-clamp-2 leading-snug font-bold text-neutral-900">{event.name}</h3>
        <p className="text-sm font-semibold text-neutral-800">{formatShowtime(event.startsAt)}</p>
        <p className="truncate text-sm text-neutral-600">{event.venue}</p>

        {/* Price above a full-width button, so it fits cards from 150px (2-up phones) to 300px wide. */}
        <div className="mt-auto space-y-2 pt-3">
          <p className="text-base font-black text-neutral-900">{formatPrice(event.price)}</p>
          <button
            className="btn-primary w-full"
            disabled={!canBook}
            onClick={onBook}
            aria-label={canBook ? `Book ${event.name}` : `${event.name}: ${status.label}`}
          >
            {canBook ? 'Book' : status.label}
          </button>
        </div>

        {isAdmin && (
          <div className="mt-2 flex items-center border-t border-neutral-200 pt-1 text-xs">
            <span className="mr-auto min-w-0 truncate font-mono text-neutral-500" title={event.code}>{event.code}</span>
            <button className="min-h-10 min-w-10 px-2 font-bold text-neutral-800 hover:underline" onClick={onEdit}>Edit</button>
            <button className="-mr-2 min-h-10 px-2 font-bold text-rose-700 hover:underline" onClick={onDelete}>Delete</button>
          </div>
        )}
      </div>
    </article>
  );
}
