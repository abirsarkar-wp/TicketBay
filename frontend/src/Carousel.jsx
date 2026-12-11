import { useEffect, useRef, useState } from 'react';
import { formatPrice, formatShowtime } from './api.js';
import Poster, { reducedMotion } from './Poster.jsx';

const AUTOPLAY_MS = 5000;

/**
 * Horizontal, swipeable row of wide feature cards that advances one card every 5 s in an endless loop.
 * The cards are rendered twice; when the view reaches the copy it jumps back by one set, which looks identical.
 * It holds still while hovered or focused, and does not move at all when "reduce motion" is on.
 */
export default function Carousel({ title, events, onBook }) {
  const track = useRef(null);
  const [hovered, setHovered] = useState(false);
  const [focused, setFocused] = useState(false);

  function advance(direction, distance) {
    const el = track.current;
    const loopWidth = el.children[events.length].offsetLeft - el.children[0].offsetLeft;
    if (direction > 0 && el.scrollLeft >= loopWidth - 1) el.scrollLeft -= loopWidth;
    if (direction < 0 && el.scrollLeft <= 1) el.scrollLeft += loopWidth;
    el.scrollTo({ left: el.scrollLeft + direction * distance, behavior: reducedMotion() ? 'auto' : 'smooth' });
  }
  const cardStep = () => track.current.children[1].offsetLeft - track.current.children[0].offsetLeft;

  useEffect(() => {
    if (hovered || focused || reducedMotion()) return;
    const timer = setInterval(() => !document.hidden && advance(1, cardStep()), AUTOPLAY_MS);
    return () => clearInterval(timer);
  }, [hovered, focused, events.length]); // eslint-disable-line react-hooks/exhaustive-deps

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
        <h2 id="carousel-title" className="text-2xl font-black text-white sm:text-3xl">{title}</h2>
        {/* Touch users swipe; arrows are for mouse and keyboard. */}
        <div className="flex gap-2 pointer-coarse:hidden">
          <button className="btn-ghost w-10 p-0 text-lg" onClick={() => advance(-1, track.current.clientWidth * 0.9)} aria-label="Scroll back">‹</button>
          <button className="btn-ghost w-10 p-0 text-lg" onClick={() => advance(1, track.current.clientWidth * 0.9)} aria-label="Scroll forward">›</button>
        </div>
      </div>
      <div ref={track} className="flex snap-x snap-mandatory gap-4 overflow-x-auto pb-1 [scrollbar-width:none]">
        {[...events, ...events].map((event, i) => {
          const copy = i >= events.length; // the second set only exists for the seamless loop
          return (
            <article
              key={`${copy ? 'copy' : 'main'}-${event.id}`}
              aria-hidden={copy || undefined}
              inert={copy || undefined}
              className="relative w-[88%] shrink-0 snap-start overflow-hidden rounded-xl bg-neutral-900 shadow-2xl shadow-black/50 ring-1 ring-white/10 sm:w-[calc(50%-0.5rem)] xl:w-[calc(33.333%-0.7rem)]"
            >
              <Poster event={event} showName={false} className="aspect-video w-full" />
              {/* Solid-to-clear scrim keeps white text readable on any poster. */}
              <div className="absolute inset-x-0 bottom-0 bg-gradient-to-t from-black via-black/80 to-transparent p-4 pt-12 text-white">
                <p className="text-xs font-bold tracking-wide text-rose-400 uppercase">{formatShowtime(event.startsAt)}</p>
                <h3 className="truncate text-lg font-black sm:text-2xl">{event.name}</h3>
                <div className="mt-1 flex items-center justify-between gap-3">
                  <span className="truncate text-sm text-neutral-300">{event.venue}</span>
                  <button className="btn-primary shrink-0 px-3" onClick={() => onBook(event)} aria-label={`Book ${event.name}`}>
                    Book · {formatPrice(event.price)}
                  </button>
                </div>
              </div>
            </article>
          );
        })}
      </div>
    </section>
  );
}
