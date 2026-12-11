import { useState } from 'react';
import { api } from './api.js';

/** Login and registration in one card; a tab switches between them. */
export default function AuthPage({ onLogin }) {
  const [mode, setMode] = useState('login');
  const [form, setForm] = useState({ name: '', email: '', password: '' });
  const [error, setError] = useState('');
  const [busy, setBusy] = useState(false);
  const isRegister = mode === 'register';

  const update = (field) => (e) => setForm({ ...form, [field]: e.target.value });

  async function submit(e) {
    e.preventDefault();
    setError('');
    setBusy(true);
    try {
      const body = isRegister ? form : { email: form.email, password: form.password };
      onLogin(await api(`/auth/${mode}`, { method: 'POST', body }));
    } catch (err) {
      setError(err.message);
    } finally {
      setBusy(false);
    }
  }

  return (
    <div className="flex min-h-screen items-center justify-center bg-gradient-to-br from-indigo-700 via-violet-700 to-fuchsia-600 p-4">
      <div className="w-full max-w-md">
        <h1 className="mb-2 text-center text-4xl font-black text-white">🎟️ TicketBay</h1>
        <p className="mb-8 text-center text-indigo-100">Concerts, conferences, sports and theatre — book in seconds.</p>

        <form onSubmit={submit} className="space-y-4 rounded-2xl bg-white p-8 shadow-2xl">
          <div className="grid grid-cols-2 rounded-lg bg-slate-100 p-1" role="tablist">
            {['login', 'register'].map((m) => (
              <button
                key={m}
                type="button"
                role="tab"
                aria-selected={mode === m}
                onClick={() => { setMode(m); setError(''); }}
                className={`rounded-md py-2 text-sm font-semibold capitalize transition ${
                  mode === m ? 'bg-white text-indigo-700 shadow' : 'text-slate-500'
                }`}
              >
                {m === 'login' ? 'Log in' : 'Register'}
              </button>
            ))}
          </div>

          {isRegister && (
            <div>
              <label className="label" htmlFor="name">Name</label>
              <input id="name" className="input" value={form.name} onChange={update('name')} required autoComplete="name" />
            </div>
          )}
          <div>
            <label className="label" htmlFor="email">Email</label>
            <input id="email" type="email" className="input" value={form.email} onChange={update('email')} required autoComplete="email" />
          </div>
          <div>
            <label className="label" htmlFor="password">Password</label>
            <input
              id="password"
              type="password"
              className="input"
              value={form.password}
              onChange={update('password')}
              required
              minLength={isRegister ? 6 : undefined}
              autoComplete={isRegister ? 'new-password' : 'current-password'}
            />
          </div>

          {error && <p role="alert" className="rounded-lg bg-rose-50 px-3 py-2 text-sm text-rose-700">{error}</p>}

          <button className="btn-primary w-full py-2.5" disabled={busy}>
            {busy ? 'Please wait…' : isRegister ? 'Create account' : 'Log in'}
          </button>
        </form>
      </div>
    </div>
  );
}
