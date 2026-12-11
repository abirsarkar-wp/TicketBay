import { useState } from 'react';
import { api } from './api.js';

/** Login and registration in one card; a tab switches between them. */
export default function AuthPage({ initialMode = 'login', onLogin, onBack }) {
  const [mode, setMode] = useState(initialMode);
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
    <div className="relative isolate flex min-h-screen items-center justify-center bg-neutral-950 p-4">
      <img src="https://images.pexels.com/photos/30433578/pexels-photo-30433578.jpeg?auto=compress&cs=tinysrgb&w=1600" alt="" className="absolute inset-0 -z-10 h-full w-full object-cover opacity-40" />
      <div className="w-full max-w-md">
        <button onClick={onBack} className="btn mb-6 px-2 text-neutral-300 hover:bg-white/10 hover:text-white">← Back to home</button>
        <h1 className="mb-2 text-center text-4xl font-black text-white"><span className="text-rose-500">Ticket</span>Bay</h1>
        <p className="mb-8 text-center text-neutral-300">Concerts, conferences, sports and theatre — book in seconds.</p>

        <form onSubmit={submit} className="space-y-4 rounded-lg bg-white p-8 shadow-xl">
          <div className="grid grid-cols-2 border-b border-neutral-200" role="tablist">
            {['login', 'register'].map((m) => (
              <button
                key={m}
                type="button"
                role="tab"
                aria-selected={mode === m}
                onClick={() => { setMode(m); setError(''); }}
                className={`-mb-px border-b-[3px] py-2.5 text-sm font-bold transition ${
                  mode === m ? 'border-rose-600 text-neutral-900' : 'border-transparent text-neutral-500 hover:text-neutral-800'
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

          {error && <p role="alert" className="rounded-md bg-rose-50 px-3 py-2 text-sm font-medium text-rose-800">{error}</p>}

          <button className="btn-primary w-full py-2.5" disabled={busy}>
            {busy ? 'Please wait…' : isRegister ? 'Create account' : 'Log in'}
          </button>
        </form>
      </div>
    </div>
  );
}
