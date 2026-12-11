import { useEffect, useState } from 'react';
import { api, CATEGORIES, hasStarted } from './api.js';
import BookingDialog from './BookingDialog.jsx';
import Carousel from './Carousel.jsx';
import EventCard from './EventCard.jsx';
import EventForm from './EventForm.jsx';

const NO_FILTERS = { name: '', venue: '', category: '', from: '', to: '', minPrice: '', maxPrice: '' };

/** Local calendar day as YYYY-MM-DD, `offset` days from today (the value format of <input type="date">). */
const localDay = (offset = 0) => {
  const d = new Date();
  d.setDate(d.getDate() + offset);
  return d.toLocaleDateString('en-CA');
};
// [label, last day offset]; null = no date filter.
const DATE_CHIPS = [['Any date', null], ['Today', 0], ['Next 7 days', 6], ['Next 30 days', 29]];

/** Turns the filter form into search query params; date inputs cover the whole day. */
function toQuery(filters) {
  const query = new URLSearchParams();
  for (const [key, value] of Object.entries(filters)) {
    if (value === '') continue;
    if (key === 'from') query.set(key, new Date(`${value}T00:00`).toISOString());
    else if (key === 'to') query.set(key, new Date(`${value}T23:59:59.999`).toISOString());
    else query.set(key, value);
  }
  return query.toString();
}

/** Discovery page: featured carousel, quick filter chips, poster grid, booking and admin dialogs. */
export default function EventsPage({ isAdmin, notify }) {
  const [events, setEvents] = useState(null);
  const [filters, setFilters] = useState(NO_FILTERS);
  const [editing, setEditing] = useState(null); // null = closed, {} = new event, event = edit
  const [booking, setBooking] = useState(null);

  const isFiltered = Object.values(filters).some((v) => v !== '');

  async function load(active = filters) {
    try {
      const query = toQuery(active);
      setEvents(await api(query ? `/events/search?${query}` : '/events'));
    } catch (err) {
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
  const run = async (action, successMessage) => {
    try {
      await action();
      notify(successMessage);
      await load();
      return true;
    } catch (err) {
      notify(err.message, 'error');
      return false;
    }
  };

  const featured = isFiltered || !events ? [] : events.filter((e) => e.seats > 0 && !hasStarted(e)).slice(0, 6);

  return (
    <div className="space-y-6">
      {featured.length > 0 && <Carousel title="Happening soon" events={featured} onBook={setBooking} />}

      <section aria-label="Find events" className="space-y-3 rounded-lg bg-white p-4 shadow-sm ring-1 ring-neutral-200">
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
          <span className="mx-1 w-px shrink-0 bg-neutral-200" aria-hidden="true" />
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
          <summary className="cursor-pointer py-2.5 text-sm font-bold text-neutral-700 select-none hover:text-neutral-900">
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
          <h1 className="text-2xl font-black text-neutral-900">{isFiltered ? 'Search results' : 'All upcoming events'}</h1>
          <p className="text-sm text-neutral-600">
            {events && `${events.length} event${events.length === 1 ? '' : 's'}`}
            {isFiltered && ' · includes past events that match'}
          </p>
        </div>
        {isAdmin && <button className="btn-primary" onClick={() => setEditing({})}>+ New event</button>}
      </div>

      {events === null ? (
        <p className="py-16 text-center text-neutral-500">Loading events…</p>
      ) : events.length === 0 ? (
        <div className="rounded-lg border-2 border-dashed border-neutral-300 py-16 text-center text-neutral-600">
          No events match.{' '}
          {isFiltered && <button className="font-bold text-rose-700 underline" onClick={() => apply(NO_FILTERS)}>Clear filters</button>}
        </div>
      ) : (
        <div className="grid grid-cols-2 gap-3 sm:grid-cols-3 sm:gap-4 lg:grid-cols-4 xl:grid-cols-5 2xl:grid-cols-6">
          {events.map((event) => (
            <EventCard
              key={event.id}
              event={event}
              isAdmin={isAdmin}
              onBook={() => setBooking(event)}
              onEdit={() => setEditing(event)}
              onDelete={() => confirm(`Delete "${event.name}"? Its bookings are deleted too.`) && run(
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
        />
      )}
    </div>
  );
}
