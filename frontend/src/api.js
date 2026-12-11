const SESSION_KEY = 'session';

export const CATEGORIES = ['concert', 'conference', 'sports', 'theatre'];

export const loadSession = () => JSON.parse(localStorage.getItem(SESSION_KEY));
export const saveSession = (session) => localStorage.setItem(SESSION_KEY, JSON.stringify(session));
export const clearSession = () => localStorage.removeItem(SESSION_KEY);

/** Calls the API with the stored token. Throws an Error carrying the API's message on failure. */
export async function api(path, { method = 'GET', body } = {}) {
  const token = loadSession()?.token;
  const res = await fetch(`/api${path}`, {
    method,
    headers: {
      ...(body !== undefined && { 'Content-Type': 'application/json' }),
      ...(token && { Authorization: `Bearer ${token}` }),
    },
    body: body === undefined ? undefined : JSON.stringify(body),
  });

  // An expired or invalid token: drop it and go back to the login screen.
  if (res.status === 401 && token) {
    clearSession();
    window.location.reload();
  }

  const data = res.status === 204 ? null : await res.json().catch(() => null);
  if (!res.ok) throw new Error(data?.error ?? `Request failed (${res.status})`);
  return data;
}

export const hasStarted = (event) => new Date(event.startsAt) <= new Date();

export const formatDate = (iso) =>
  new Intl.DateTimeFormat(undefined, { dateStyle: 'medium', timeStyle: 'short' }).format(new Date(iso));

/** "Sat, 14 Dec · 5:00 pm" — the compact form used on cards. */
export const formatShowtime = (iso) =>
  new Intl.DateTimeFormat(undefined, { weekday: 'short', day: 'numeric', month: 'short', hour: 'numeric', minute: '2-digit' })
    .format(new Date(iso));

export const formatPrice = (amount) =>
  new Intl.NumberFormat('en-IN', { style: 'currency', currency: 'INR' }).format(amount);

// Same rounding as the API, so the total shown is the total charged.
export const totalPrice = (price, tickets) => Math.round(price * tickets * 100) / 100;

/** The admin form's gallery text: one URL per line, blanks ignored. */
export const galleryList = (text) => text.split('\n').map((url) => url.trim()).filter(Boolean);

/** The admin event form as the API body. */
export function eventBody(form, event) {
  const { seats, ...rest } = form;
  return {
    ...rest,
    startsAt: new Date(form.startsAt).toISOString(),
    price: Number(form.price),
    // Unchanged seats are left out: the count shown is from when the form opened, and bookings since then must not be undone.
    ...(Number(seats) !== event.seats && { seats: Number(seats) }),
    posterUrl: form.posterUrl.trim() || null,
    gallery: galleryList(form.gallery),
  };
}

/** Turns the filter form into search query params; date inputs cover the whole day. */
export function toQuery(filters) {
  const query = new URLSearchParams();
  for (const [key, value] of Object.entries(filters)) {
    if (value === '') continue;
    if (key === 'from') query.set(key, new Date(`${value}T00:00`).toISOString());
    else if (key === 'to') query.set(key, new Date(`${value}T23:59:59.999`).toISOString());
    else query.set(key, value);
  }
  return query.toString();
}
