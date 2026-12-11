import { useEffect, useRef, useState } from 'react';
import { CATEGORIES } from './api.js';

/** ISO (UTC) → value for <input type="datetime-local"> in the browser's time zone. */
const toLocalInput = (iso) => {
  const d = new Date(iso);
  return new Date(d.getTime() - d.getTimezoneOffset() * 60000).toISOString().slice(0, 16);
};

/** Create/edit modal for admins. A native <dialog> gives focus trapping and Escape-to-close for free. */
export default function EventForm({ event, onClose, onSave }) {
  const dialog = useRef(null);
  const [busy, setBusy] = useState(false);
  const [form, setForm] = useState({
    code: event.code ?? '',
    name: event.name ?? '',
    venue: event.venue ?? '',
    category: event.category ?? CATEGORIES[0],
    startsAt: event.startsAt ? toLocalInput(event.startsAt) : '',
    price: event.price ?? '',
    seats: event.seats ?? '',
  });

  useEffect(() => { dialog.current.showModal(); }, []);
  const update = (field) => (e) => setForm({ ...form, [field]: e.target.value });

  async function submit(e) {
    e.preventDefault();
    setBusy(true);
    await onSave({
      ...form,
      startsAt: new Date(form.startsAt).toISOString(),
      price: Number(form.price),
      seats: Number(form.seats),
    });
    setBusy(false);
  }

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
      className="m-auto w-full max-w-lg rounded-2xl bg-white p-0 shadow-2xl"
    >
      <form onSubmit={submit} className="space-y-4 p-6">
        <h2 id="event-form-title" className="text-xl font-black text-slate-900">
          {event.id ? 'Edit event' : 'New event'}
        </h2>
        <div className="grid gap-4 sm:grid-cols-2">
          {field('code', 'Event code', { placeholder: 'ROCK-2027' })}
          <div>
            <label className="label" htmlFor="ev-category">Category</label>
            <select id="ev-category" className="input capitalize" value={form.category} onChange={update('category')}>
              {CATEGORIES.map((c) => <option key={c} value={c}>{c}</option>)}
            </select>
          </div>
        </div>
        {field('name', 'Name')}
        {field('venue', 'Venue')}
        {field('startsAt', 'Date & time', { type: 'datetime-local' })}
        <div className="grid gap-4 sm:grid-cols-2">
          {field('price', 'Ticket price (₹)', { type: 'number', min: 0, step: '0.01' })}
          {field('seats', 'Seats available', { type: 'number', min: 0, step: 1 })}
        </div>
        <div className="flex justify-end gap-2 pt-2">
          <button type="button" className="btn-ghost" onClick={() => dialog.current.close()}>Cancel</button>
          <button className="btn-primary" disabled={busy}>{busy ? 'Saving…' : 'Save event'}</button>
        </div>
      </form>
    </dialog>
  );
}
