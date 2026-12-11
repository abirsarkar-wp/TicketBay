import { useEffect, useRef, useState } from 'react';
import { CATEGORIES } from './api.js';
import Poster from './Poster.jsx';

/** ISO (UTC) → value for <input type="datetime-local"> in the browser's time zone. */
const toLocalInput = (iso) => {
  const d = new Date(iso);
  return new Date(d.getTime() - d.getTimezoneOffset() * 60000).toISOString().slice(0, 16);
};

/**
 * Create/edit dialog for admins; when editing it also offers Add seats.
 * `onSave`, `onAddSeats` and `onCancelEvent` resolve to true on success, which closes the dialog.
 */
export default function EventForm({ event, onClose, onSave, onAddSeats, onCancelEvent }) {
  const dialog = useRef(null);
  const [busy, setBusy] = useState(false);
  const [seatsToAdd, setSeatsToAdd] = useState(50);
  const [form, setForm] = useState({
    code: event.code ?? '',
    name: event.name ?? '',
    venue: event.venue ?? '',
    category: event.category ?? CATEGORIES[0],
    startsAt: event.startsAt ? toLocalInput(event.startsAt) : '',
    price: event.price ?? '',
    seats: event.seats ?? '',
    posterUrl: event.posterUrl ?? '',
    gallery: (event.gallery ?? []).join('\n'),
  });

  useEffect(() => { dialog.current.showModal(); }, []);
  const update = (field) => (e) => setForm({ ...form, [field]: e.target.value });

  async function act(request) {
    setBusy(true);
    const ok = await request();
    setBusy(false);
    if (ok) dialog.current.close();
  }

  const galleryList = form.gallery.split('\n').map((url) => url.trim()).filter(Boolean);

  const submit = (e) => {
    e.preventDefault();
    const { seats, ...rest } = form;
    act(() => onSave({
      ...rest,
      startsAt: new Date(form.startsAt).toISOString(),
      price: Number(form.price),
      // Unchanged seats are left out: the count shown is from when the form opened, and bookings since then must not be undone.
      ...(Number(seats) !== event.seats && { seats: Number(seats) }),
      posterUrl: form.posterUrl.trim() || null,
      gallery: galleryList,
    }));
  };

  const field = (id, label, props) => (
    <div>
      <label className="label" htmlFor={`ev-${id}`}>{label}</label>
      <input id={`ev-${id}`} className="input" value={form[id]} onChange={update(id)} required {...props} />
    </div>
  );

  return (
    <dialog
      ref={dialog}
      onClose={onClose}
      aria-labelledby="event-form-title"
      className="m-auto w-full max-w-2xl overflow-y-auto rounded-lg bg-neutral-900 p-0 shadow-2xl max-sm:mb-0 max-sm:max-w-none max-sm:rounded-b-none"
    >
      <form onSubmit={submit} className="space-y-4 p-4 sm:p-6">
        <h2 id="event-form-title" className="text-xl font-black text-white">
          {event.id ? 'Edit event' : 'New event'}
        </h2>
        <div className="flex gap-5">
          <Poster event={{ ...form, posterUrl: form.posterUrl.trim(), gallery: galleryList }} className="hidden aspect-[2/3] w-32 shrink-0 rounded-md sm:flex" />
          <div className="grid flex-1 gap-4 sm:grid-cols-2">
            {field('code', 'Event code', { placeholder: 'ROCK-2027' })}
            <div>
              <label className="label" htmlFor="ev-category">Category</label>
              <select id="ev-category" className="input capitalize" value={form.category} onChange={update('category')}>
                {CATEGORIES.map((c) => <option key={c} value={c}>{c}</option>)}
              </select>
            </div>
            <div className="sm:col-span-2">{field('name', 'Name')}</div>
            <div className="sm:col-span-2">{field('venue', 'Venue')}</div>
            <div className="sm:col-span-2">
              {field('posterUrl', 'Poster image or video URL (optional)', { type: 'url', required: false, placeholder: 'https://… (.jpg, .png, .mp4, .webm)' })}
            </div>
            <div className="sm:col-span-2">
              <label className="label" htmlFor="ev-gallery">More images or videos (optional, one URL per line, up to 10)</label>
              <textarea id="ev-gallery" rows={3} className="input font-mono text-xs" value={form.gallery} onChange={update('gallery')}
                placeholder={'https://…/crowd.jpg\nhttps://…/stage.mp4'} />
              <p className="mt-1 text-xs text-neutral-400">They slide in a loop with the poster.</p>
            </div>
            <div className="sm:col-span-2">{field('startsAt', 'Date & time', { type: 'datetime-local' })}</div>
            {field('price', 'Ticket price (₹)', { type: 'number', min: 0, step: '0.01' })}
            {field('seats', 'Seats available', { type: 'number', min: 0, step: 1 })}
          </div>
        </div>
        <div className="flex justify-end gap-2 pt-2">
          <button type="button" className="btn-ghost" onClick={() => dialog.current.close()}>Cancel</button>
          <button className="btn-primary" disabled={busy}>{busy ? 'Saving…' : 'Save event'}</button>
        </div>
      </form>

      {event.id && (
        <form
          onSubmit={(e) => { e.preventDefault(); act(() => onAddSeats(seatsToAdd)); }}
          className="flex flex-wrap items-end gap-3 border-t border-white/10 bg-neutral-950 px-4 py-4 pb-[max(1rem,env(safe-area-inset-bottom))] sm:px-6"
        >
          <div>
            <label className="label" htmlFor="ev-add-seats">Add seats</label>
            <input
              id="ev-add-seats"
              type="number"
              min="1"
              step="1"
              required
              className="input w-28"
              value={Number.isNaN(seatsToAdd) ? '' : seatsToAdd}
              onChange={(e) => setSeatsToAdd(e.target.valueAsNumber)}
            />
          </div>
          <button className="btn-ghost" disabled={busy}>Add seats</button>
          <p className="text-xs text-neutral-400">Adds to the {event.seats} seats left now.</p>
          <button type="button" className="btn-danger sm:ml-auto" disabled={busy} onClick={() => act(onCancelEvent)}>
            Cancel event
          </button>
        </form>
      )}
    </dialog>
  );
}
