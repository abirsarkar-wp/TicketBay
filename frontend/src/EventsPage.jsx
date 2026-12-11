import { useEffect, useRef, useState } from 'react';
import { api, CATEGORIES, hasStarted, toQuery } from './api.js';
import BookingDialog from './BookingDialog.jsx';
import Carousel from './Carousel.jsx';
import EventCard from './EventCard.jsx';
import EventForm from './EventForm.jsx';
import { isVideoUrl } from './Poster.jsx';

const NO_FILTERS = { name: '', venue: '', category: '', from: '', to: '', minPrice: '', maxPrice: '' };

/** Local calendar day as YYYY-MM-DD, `offset` days from today (the value format of <input type="date">). */
const localDay = (offset = 0) => {
  const d = new Date();
  d.setDate(d.getDate() + offset);
  return d.toLocaleDateString('en-CA');
};
// [label, last day offset]; null = no date filter.
const DATE_CHIPS = [['Any date', null], ['Today', 0], ['Next 7 days', 6], ['Next 30 days', 29]];

/** Discovery page: featured carousel, quick filter chips, poster grid, booking and admin dialogs. */
export default function EventsPage({ isAdmin, notify }) {
  const [events, setEvents] = useState(null);
  const [filters, setFilters] = useState(NO_FILTERS);
  const [editing, setEditing] = useState(null); // null = closed, {} = new event, event = edit
  const [booking, setBooking] = useState(null);

  const isFiltered = Object.values(filters).some((v) => v !== '');

  // Only the newest request may fill the grid: a slow reply to an older filter click must not overwrite it.
  const latestLoad = useRef(0);
  async function load(active = filters) {
    const id = ++latestLoad.current;
    try {
      const query = toQuery(active);
      const found = await api(query ? `/events/search?${query}` : '/events');
      if (id === latestLoad.current) setEvents(found);
    } catch (err) {
      if (id !== latestLoad.current) return;
      notify(err.message, 'error');
      setEvents([]);
    }
  }

  useEffect(() => { load(); }, []); // eslint-disable-line react-hooks/exhaustive-deps

  /** Chips and Clear apply at once; typed fields apply on Search. */
  const apply = (changes) => {
    const next = { ...filters, ...changes };
    setFilters(next);
    load(next);
  };
  const update = (field) => (e) => setFilters({ ...filters, [field]: e.target.value });

  // Runs an API action, reports the outcome, and refreshes the list. Returns whether it worked.
  // The success message can be a function of the API's reply.
  const run = async (action, successMessage) => {
    try {
      const result = await action();
      notify(typeof successMessage === 'function' ? successMessage(result) : successMessage);
      await load();
      return true;
    } catch (err) {
      notify(err.message, 'error');
      return false;
    }
  };

  const featured = isFiltered || !events ? [] : events.filter((e) => e.seats > 0 && !hasStarted(e)).slice(0, 6);

  // Ambient glow: the first featured photo, blurred far out of focus behind the top of the page.
  const backdrop = featured.flatMap((e) => [e.posterUrl, ...(e.gallery ?? [])]).find((url) => url && !isVideoUrl(url));

  return (
    <div className="space-y-6">
      {backdrop && (
        <img src={backdrop} alt="" aria-hidden="true"
          className="pointer-events-none absolute inset-x-0 top-0 -z-10 h-[70vh] w-full object-cover opacity-30 blur-3xl [mask-image:linear-gradient(to_bottom,black,transparent)]" />
      )}
      {featured.length > 0 && <Carousel title="Happening soon" events={featured} onBook={setBooking} />}

      <section aria-label="Find events" className="space-y-3 rounded-xl bg-neutral-900/80 p-4 ring-1 ring-white/10">
        <form onSubmit={(e) => { e.preventDefault(); load(); }} className="flex gap-2">
          <label htmlFor="f-name" className="sr-only">Search events by name</label>
          <input
            id="f-name"
            type="search"
            className="input py-2.5 text-base"
            placeholder="Search events, artists, teams…"
            value={filters.name}
            onChange={update('name')}
          />
          <button className="btn-primary px-5">Search</button>
        </form>

        <div className="-mx-4 flex gap-2 overflow-x-auto px-4 pb-1 [scrollbar-width:none] sm:mx-0 sm:flex-wrap sm:px-0" role="group" aria-label="Category and date">
          <button type="button" className="chip" aria-pressed={filters.category === ''} onClick={() => apply({ category: '' })}>
            All
          </button>
          {CATEGORIES.map((c) => (
            <button key={c} type="button" className="chip capitalize" aria-pressed={filters.category === c} onClick={() => apply({ category: c })}>
              {c}
            </button>
          ))}
          <span className="mx-1 w-px shrink-0 bg-neutral-800" aria-hidden="true" />
          {DATE_CHIPS.map(([label, last]) => {
            const range = last === null ? { from: '', to: '' } : { from: localDay(0), to: localDay(last) };
            return (
              <button key={label} type="button" className="chip"
                aria-pressed={filters.from === range.from && filters.to === range.to}
                onClick={() => apply(range)}>
                {label}
              </button>
            );
          })}
        </div>

        <details className="group">
          <summary className="cursor-pointer py-2.5 text-sm font-bold text-neutral-300 select-none hover:text-white">
            More filters: venue, price, dates
          </summary>
          <form
            onSubmit={(e) => { e.preventDefault(); load(); }}
            className="mt-3 grid gap-3 sm:grid-cols-2 lg:grid-cols-6"
          >
            <div className="lg:col-span-2">
              <label className="label" htmlFor="f-venue">Venue</label>
              <input id="f-venue" className="input" placeholder="e.g. Arena" value={filters.venue} onChange={update('venue')} />
            </div>
            <div>
              <label className="label" htmlFor="f-min">Min price</label>
              <input id="f-min" type="number" min="0" step="any" className="input" value={filters.minPrice} onChange={update('minPrice')} />
            </div>
            <div>
              <label className="label" htmlFor="f-max">Max price</label>
              <input id="f-max" type="number" min="0" step="any" className="input" value={filters.maxPrice} onChange={update('maxPrice')} />
            </div>
            <div>
              <label className="label" htmlFor="f-from">From</label>
              <input id="f-from" type="date" className="input" value={filters.from} onChange={update('from')} />
            </div>
            <div>
              <label className="label" htmlFor="f-to">To</label>
              <input id="f-to" type="date" className="input" value={filters.to} onChange={update('to')} />
            </div>
            <div className="flex gap-2 sm:col-span-2 lg:col-span-6">
              <button className="btn-primary">Apply filters</button>
              <button type="button" className="btn-ghost" onClick={() => apply(NO_FILTERS)}>Clear all</button>
            </div>
          </form>
        </details>
      </section>

      <div className="flex flex-wrap items-end justify-between gap-3">
        <div>
          <h1 className="text-2xl font-black text-white sm:text-3xl">{isFiltered ? 'Search results' : 'All upcoming events'}</h1>
          <p className="text-sm text-neutral-400">
            {events && `${events.length} event${events.length === 1 ? '' : 's'}`}
            {isFiltered && ' · includes past events that match'}
          </p>
        </div>
        {isAdmin && <button className="btn-primary" onClick={() => setEditing({})}>+ New event</button>}
      </div>

      {events === null ? (
        <div role="status" className="grid grid-cols-2 gap-3 sm:grid-cols-3 sm:gap-4 lg:grid-cols-4 xl:grid-cols-5 2xl:grid-cols-6">
          <span className="sr-only">Loading events…</span>
          {Array.from({ length: 12 }, (_, i) => (
            <div key={i} aria-hidden="true" className="overflow-hidden rounded-xl bg-neutral-900 ring-1 ring-white/10 motion-safe:animate-shimmer" style={{ animationDelay: `${i * 80}ms` }}>
              <div className="aspect-[2/3] bg-neutral-800" />
              <div className="space-y-2 p-3"><div className="h-3 w-1/3 rounded bg-neutral-800" /><div className="h-4 w-4/5 rounded bg-neutral-800" /><div className="h-3 w-1/2 rounded bg-neutral-800" /><div className="mt-4 h-10 rounded-md bg-neutral-800" /></div>
            </div>
          ))}
        </div>
      ) : events.length === 0 ? (
        <div className="rounded-lg border-2 border-dashed border-white/15 py-16 text-center text-neutral-400">
          No events match.{' '}
          {isFiltered && <button className="font-bold text-rose-400 underline" onClick={() => apply(NO_FILTERS)}>Clear filters</button>}
        </div>
      ) : (
        <div className="grid grid-cols-2 gap-3 sm:grid-cols-3 sm:gap-4 lg:grid-cols-4 xl:grid-cols-5 2xl:grid-cols-6">
          {events.map((event, i) => (
            <EventCard
              key={event.id}
              style={{ animationDelay: `${Math.min(i, 12) * 40}ms` }} // one after another, at most half a second in all
              event={event}
              isAdmin={isAdmin}
              onBook={() => setBooking(event)}
              onEdit={() => setEditing(event)}
              onDelete={() => confirm(`Delete "${event.name}"? This cannot be undone.`) && run(
                () => api(`/events/${event.id}`, { method: 'DELETE' }),
                `Deleted ${event.name}`,
              )}
            />
          ))}
        </div>
      )}

      {booking && (
        <BookingDialog
          event={booking}
          onClose={() => setBooking(null)}
          onConfirm={(tickets) => run(
            () => api(`/events/${booking.id}/book`, { method: 'POST', body: { tickets } }),
            `Booked ${tickets} ticket${tickets > 1 ? 's' : ''} for ${booking.name}`,
          )}
        />
      )}

      {editing && (
        <EventForm
          event={editing}
          onClose={() => setEditing(null)}
          onSave={(body) => run(
            () => (editing.id
              ? api(`/events/${editing.id}`, { method: 'PUT', body })
              : api('/events', { method: 'POST', body })),
            editing.id ? 'Event updated' : 'Event created',
          )}
          onAddSeats={(seats) => run(
            () => api(`/events/${editing.id}/add-seats`, { method: 'POST', body: { seats } }),
            `Added ${seats} seats to ${editing.name}`,
          )}
          onCancelEvent={async () => {
            if (!confirm(`Cancel "${editing.name}"? Every ticket is cancelled, customers see it in My bookings, and the event is taken off sale. This cannot be undone.`)) return false;
            return run(
              () => api(`/events/${editing.id}/cancel`, { method: 'POST' }),
              ({ cancelledBookings: n }) => `Cancelled ${editing.name} and ${n} booking${n === 1 ? '' : 's'}`,
            );
          }}
        />
      )}
    </div>
  );
}
