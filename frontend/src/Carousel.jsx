import { useEffect, useRef, useState } from 'react';
import { formatPrice, formatShowtime } from './api.js';
import Poster from './Poster.jsx';

const AUTOPLAY_MS = 5000;
const reducedMotion = () => matchMedia('(prefers-reduced-motion: reduce)').matches;

/**
 * Horizontal, swipeable row of wide feature cards that advances one card every 5 s and loops.
 * It holds still while the pointer or keyboard focus is on it, and has a pause button (WCAG 2.2.2).
 * With "reduce motion" on, it starts paused.
 */
export default function Carousel({ title, events, onBook }) {
  const track = useRef(null);
  const [playing, setPlaying] = useState(() => !reducedMotion());
  const [hovered, setHovered] = useState(false);
  const [focused, setFocused] = useState(false);

  const scrollTo = (left) => track.current.scrollTo({ left, behavior: reducedMotion() ? 'auto' : 'smooth' });
  const scroll = (direction) => scrollTo(track.current.scrollLeft + direction * track.current.clientWidth * 0.9);

  useEffect(() => {
    if (!playing || hovered || focused) return;
    const timer = setInterval(() => {
      const el = track.current;
      if (document.hidden || !el) return;
      const step = el.firstElementChild.offsetWidth + parseFloat(getComputedStyle(el).columnGap);
      const atEnd = el.scrollLeft + el.clientWidth >= el.scrollWidth - 4;
      scrollTo(atEnd ? 0 : el.scrollLeft + step);
    }, AUTOPLAY_MS);
    return () => clearInterval(timer);
  }, [playing, hovered, focused]);

  return (
    <section
      aria-labelledby="carousel-title"
      aria-roledescription="carousel"
      onPointerEnter={() => setHovered(true)}
      onPointerLeave={() => setHovered(false)}
      onFocus={() => setFocused(true)}
      onBlur={(e) => !e.currentTarget.contains(e.relatedTarget) && setFocused(false)}
    >
      <div className="mb-3 flex items-center justify-between">
        <h2 id="carousel-title" className="text-xl font-black text-neutral-900">{title}</h2>
        <div className="flex gap-2">
          <button
            className="btn-ghost w-10 p-0"
            onClick={() => setPlaying(!playing)}
            aria-label={playing ? 'Pause automatic sliding' : 'Start automatic sliding'}
          >
            {playing ? '❚❚' : '▶'}
          </button>
          {/* Touch users swipe; arrows are for mouse and keyboard. */}
          <button className="btn-ghost w-10 p-0 text-lg pointer-coarse:hidden" onClick={() => scroll(-1)} aria-label="Scroll back">‹</button>
          <button className="btn-ghost w-10 p-0 text-lg pointer-coarse:hidden" onClick={() => scroll(1)} aria-label="Scroll forward">›</button>
        </div>
      </div>
      <div ref={track} className="flex snap-x snap-mandatory gap-4 overflow-x-auto pb-1 [scrollbar-width:none]">
        {events.map((event) => (
          <article
            key={event.id}
            className="relative w-[85%] shrink-0 snap-start overflow-hidden rounded-lg bg-neutral-900 shadow-md sm:w-[calc(50%-0.5rem)] lg:w-[calc(33.333%-0.7rem)] 2xl:w-[calc(25%-0.75rem)]"
          >
            <Poster event={event} showName={false} className="aspect-video w-full" />
            {/* Solid-to-clear scrim keeps white text readable on any poster. */}
            <div className="absolute inset-x-0 bottom-0 bg-gradient-to-t from-black via-black/80 to-transparent p-4 pt-12 text-white">
              <p className="text-xs font-bold tracking-wide text-rose-400 uppercase">{formatShowtime(event.startsAt)}</p>
              <h3 className="truncate text-lg font-black">{event.name}</h3>
              <div className="mt-1 flex items-center justify-between gap-3">
                <span className="truncate text-sm text-neutral-300">{event.venue}</span>
                <button className="btn-primary shrink-0 px-3" onClick={() => onBook(event)} aria-label={`Book ${event.name}`}>
                  Book · {formatPrice(event.price)}
                </button>
              </div>
            </div>
          </article>
        ))}
      </div>
    </section>
  );
}
