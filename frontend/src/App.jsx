import { useState } from 'react';
import { loadSession, saveSession, clearSession } from './api.js';
import AuthPage from './AuthPage.jsx';
import EventsPage from './EventsPage.jsx';
import BookingsPage from './BookingsPage.jsx';

export default function App() {
  const [session, setSession] = useState(loadSession);
  const [page, setPage] = useState('events');
  const [toast, setToast] = useState(null);

  const notify = (message, kind = 'success') => {
    setToast({ message, kind });
    setTimeout(() => setToast(null), 3500);
  };

  if (!session) {
    return <AuthPage onLogin={(s) => { saveSession(s); setSession(s); }} />;
  }

  const logout = () => { clearSession(); setSession(null); setPage('events'); };
  const navButton = (id, label) => (
    <button
      onClick={() => setPage(id)}
      aria-current={page === id ? 'page' : undefined}
      className={`rounded-lg px-3 py-1.5 text-sm font-semibold transition ${
        page === id ? 'bg-white/20 text-white' : 'text-indigo-100 hover:bg-white/10'
      }`}
    >
      {label}
    </button>
  );

  return (
    <div className="min-h-screen">
      <header className="bg-gradient-to-r from-indigo-700 via-violet-700 to-fuchsia-700 text-white shadow-lg">
        <div className="mx-auto flex max-w-6xl flex-wrap items-center gap-3 px-4 py-4">
          <span className="mr-4 text-xl font-black tracking-tight">🎟️ TicketBay</span>
          <nav className="flex gap-1">
            {navButton('events', 'Events')}
            {navButton('bookings', 'My Bookings')}
          </nav>
          <div className="ml-auto flex items-center gap-3 text-sm">
            <span className="hidden sm:inline">
              {session.user.name}
              {session.user.role === 'admin' && (
                <span className="ml-2 rounded-full bg-amber-300 px-2 py-0.5 text-xs font-bold text-amber-900">ADMIN</span>
              )}
            </span>
            <button onClick={logout} className="rounded-lg border border-white/30 px-3 py-1.5 font-semibold hover:bg-white/10">
              Log out
            </button>
          </div>
        </div>
      </header>

      <main className="mx-auto max-w-6xl px-4 py-8">
        {page === 'events'
          ? <EventsPage isAdmin={session.user.role === 'admin'} notify={notify} />
          : <BookingsPage notify={notify} />}
      </main>

      {toast && (
        <div
          role="status"
          className={`fixed right-4 bottom-4 z-50 max-w-sm rounded-xl px-4 py-3 text-sm font-medium text-white shadow-xl ${
            toast.kind === 'error' ? 'bg-rose-600' : 'bg-emerald-600'
          }`}
        >
          {toast.message}
        </div>
      )}
    </div>
  );
}
