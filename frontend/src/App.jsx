import { useRef, useState } from 'react';
import { flushSync } from 'react-dom';
import { loadSession, saveSession, clearSession } from './api.js';
import AuthPage from './AuthPage.jsx';
import Landing from './Landing.jsx';
import EventsPage from './EventsPage.jsx';
import BookingsPage from './BookingsPage.jsx';
import { reducedMotion } from './Poster.jsx';

/** Runs a page change as a cross-fade where the browser can (View Transitions API); elsewhere it just happens. */
const smoothly = (update) => (document.startViewTransition && !reducedMotion()
  ? document.startViewTransition(() => flushSync(update))
  : update());

export default function App() {
  const [session, setSession] = useState(loadSession);
  const [page, setPage] = useState('events');
  const [toast, setToast] = useState(null);
  const [authMode, setAuthMode] = useState(null); // null shows the landing page; 'login' | 'register' the form

  const toastTimer = useRef();
  const notify = (message, kind = 'success') => {
    setToast({ message, kind });
    clearTimeout(toastTimer.current); // an older message's timer must not close this one early
    toastTimer.current = setTimeout(() => setToast(null), 3500);
  };

  if (!session) {
    if (!authMode) return <Landing onAuth={(mode) => smoothly(() => setAuthMode(mode))} />;
    return <AuthPage key={authMode} initialMode={authMode} onBack={() => smoothly(() => setAuthMode(null))} onLogin={(s) => { saveSession(s); smoothly(() => setSession(s)); }} />;
  }

  const logout = () => { clearSession(); smoothly(() => { setSession(null); setPage('events'); setAuthMode(null); }); };
  const tab = (id, label) => (
    <button
      onClick={() => smoothly(() => setPage(id))}
      aria-current={page === id ? 'page' : undefined}
      className={`h-14 border-b-[3px] px-2 text-sm font-bold whitespace-nowrap transition sm:px-3 ${
        page === id ? 'border-rose-500 text-white' : 'border-transparent text-neutral-400 hover:text-white'
      }`}
    >
      {label}
    </button>
  );

  return (
    <div className="relative isolate min-h-screen bg-neutral-950 text-white">
      <header className="sticky top-0 z-30 border-b border-white/10 bg-neutral-950 text-white">
        <div className="mx-auto flex max-w-[96rem] items-center gap-1 px-3 sm:gap-2 sm:px-6">
          <span className="mr-1 text-base font-black tracking-tight sm:mr-4 sm:text-lg">
            <span className="text-rose-500">Ticket</span>Bay
          </span>
          <nav className="flex">
            {tab('events', 'Events')}
            {tab('bookings', <><span className="hidden sm:inline">My </span>Bookings</>)}
          </nav>
          <div className="ml-auto flex items-center gap-3 text-sm">
            <span className="hidden font-semibold sm:inline">{session.user.name}</span>
            {session.user.role === 'admin' && (
              <span className="hidden rounded bg-rose-600 px-1.5 py-0.5 text-[11px] font-black tracking-wider sm:inline">ADMIN</span>
            )}
            <button onClick={logout} className="min-h-10 rounded-md px-2 font-bold whitespace-nowrap text-neutral-300 hover:bg-white/10 hover:text-white">
              Log out
            </button>
          </div>
        </div>
      </header>

      <main className="mx-auto max-w-[96rem] px-3 py-5 sm:px-6 sm:py-6">
        {page === 'events'
          ? <EventsPage isAdmin={session.user.role === 'admin'} notify={notify} />
          : <BookingsPage notify={notify} />}
      </main>

      {toast && (
        <div
          role="status"
          className={`toast-in fixed bottom-[max(1.25rem,env(safe-area-inset-bottom))] left-1/2 z-50 w-max max-w-[90vw] -translate-x-1/2 rounded-md px-4 py-3 text-sm font-semibold text-white shadow-lg ${
            toast.kind === 'error' ? 'bg-rose-700' : 'bg-neutral-900'
          }`}
        >
          {toast.message}
        </div>
      )}
    </div>
  );
}
