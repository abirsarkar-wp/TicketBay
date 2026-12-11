import { useEffect, useState } from 'react';
import { api, CATEGORIES } from './api.js';
import EventCard from './EventCard.jsx';
import EventForm from './EventForm.jsx';

const NO_FILTERS = { name: '', venue: '', category: '', from: '', to: '', minPrice: '', maxPrice: '' };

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

/** Dashboard: upcoming events, search filters, booking, and admin controls. */
export default function EventsPage({ isAdmin, notify }) {
  const [events, setEvents] = useState(null);
  const [filters, setFilters] = useState(NO_FILTERS);
  const [applied, setApplied] = useState(NO_FILTERS);
  const [editing, setEditing] = useState(null); // null = closed, {} = new event, event = edit

  const isFiltered = Object.values(applied).some((v) => v !== '');

  async function load(active = applied) {
    try {
      const query = toQuery(active);
      setEvents(await api(query ? `/events/search?${query}` : '/events'));
    } catch (err) {
      notify(err.message, 'error');
      setEvents([]);
    }
  }

  useEffect(() => { load(); }, []); // eslint-disable-line react-hooks/exhaustive-deps

  const apply = (next) => { setApplied(next); load(next); };
  const update = (field) => (e) => setFilters({ ...filters, [field]: e.target.value });

  // Runs an API action, reports the outcome, and refreshes the list.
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

  return (
    <div className="space-y-6">
      <div className="flex flex-wrap items-end justify-between gap-4">
        <div>
          <h1 className="text-3xl font-black tracking-tight text-slate-900">
            {isFiltered ? 'Search results' : 'Upcoming events'}
          </h1>
          <p className="text-slate-500">
            {isFiltered ? 'Includes past events that match your filters.' : 'Grab your seats before they are gone.'}
          </p>
        </div>
        {isAdmin && <button className="btn-primary" onClick={() => setEditing({})}>+ New event</button>}
      </div>

      <form
        onSubmit={(e) => { e.preventDefault(); apply(filters); }}
        className="grid gap-3 rounded-2xl border border-slate-200 bg-white p-4 shadow-sm sm:grid-cols-2 lg:grid-cols-4"
        aria-label="Search events"
      >
        <div>
          <label className="label" htmlFor="f-name">Name</label>
          <input id="f-name" className="input" placeholder="e.g. Jazz" value={filters.name} onChange={update('name')} />
        </div>
        <div>
          <label className="label" htmlFor="f-venue">Venue</label>
          <input id="f-venue" className="input" placeholder="e.g. Arena" value={filters.venue} onChange={update('venue')} />
        </div>
        <div>
          <label className="label" htmlFor="f-category">Category</label>
          <select id="f-category" className="input capitalize" value={filters.category} onChange={update('category')}>
            <option value="">All categories</option>
            {CATEGORIES.map((c) => <option key={c} value={c}>{c}</option>)}
          </select>
        </div>
        <div className="grid grid-cols-2 gap-2">
          <div>
            <label className="label" htmlFor="f-min">Min price</label>
            <input id="f-min" type="number" min="0" step="any" className="input" value={filters.minPrice} onChange={update('minPrice')} />
          </div>
          <div>
            <label className="label" htmlFor="f-max">Max price</label>
            <input id="f-max" type="number" min="0" step="any" className="input" value={filters.maxPrice} onChange={update('maxPrice')} />
          </div>
        </div>
        <div>
          <label className="label" htmlFor="f-from">From</label>
          <input id="f-from" type="date" className="input" value={filters.from} onChange={update('from')} />
        </div>
        <div>
          <label className="label" htmlFor="f-to">To</label>
          <input id="f-to" type="date" className="input" value={filters.to} onChange={update('to')} />
        </div>
        <div className="flex items-end gap-2 lg:col-span-2">
          <button className="btn-primary flex-1">Search</button>
          <button type="button" className="btn-ghost" onClick={() => { setFilters(NO_FILTERS); apply(NO_FILTERS); }}>
            Clear
          </button>
        </div>
      </form>

      {events === null ? (
        <p className="py-16 text-center text-slate-400">Loading events…</p>
      ) : events.length === 0 ? (
        <div className="rounded-2xl border-2 border-dashed border-slate-200 py-16 text-center text-slate-500">
          No events found.
        </div>
      ) : (
        <div className="grid gap-5 sm:grid-cols-2 lg:grid-cols-3">
          {events.map((event) => (
            <EventCard
              key={event.id}
              event={event}
              isAdmin={isAdmin}
              onBook={(tickets) => run(
                () => api(`/events/${event.id}/book`, { method: 'POST', body: { tickets } }),
                `Booked ${tickets} ticket${tickets > 1 ? 's' : ''} for ${event.name}`,
              )}
              onAddSeats={(seats) => run(
                () => api(`/events/${event.id}/add-seats`, { method: 'POST', body: { seats } }),
                `Added ${seats} seats to ${event.name}`,
              )}
              onEdit={() => setEditing(event)}
              onDelete={() => confirm(`Delete "${event.name}"? Its bookings are deleted too.`) && run(
                () => api(`/events/${event.id}`, { method: 'DELETE' }),
                `Deleted ${event.name}`,
              )}
            />
          ))}
        </div>
      )}

      {editing && (
        <EventForm
          event={editing}
          onClose={() => setEditing(null)}
          onSave={async (body) => {
            const ok = await run(
              () => (editing.id
                ? api(`/events/${editing.id}`, { method: 'PUT', body })
                : api('/events', { method: 'POST', body })),
              editing.id ? 'Event updated' : 'Event created',
            );
            if (ok) setEditing(null);
          }}
        />
      )}
    </div>
  );
}
