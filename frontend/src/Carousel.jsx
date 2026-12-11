import { useRef } from 'react';
import { formatPrice, formatShowtime } from './api.js';
import Poster from './Poster.jsx';

/** Horizontal, swipeable row of wide feature cards. CSS scroll-snap does the work; the arrows only scroll. */
export default function Carousel({ title, events, onBook }) {
  const track = useRef(null);
  const scroll = (direction) =>
    track.current.scrollBy({
      left: direction * track.current.clientWidth * 0.9,
      behavior: matchMedia('(prefers-reduced-motion: reduce)').matches ? 'auto' : 'smooth',
    });

  return (
    <section aria-labelledby="carousel-title">
      <div className="mb-3 flex items-center justify-between">
        <h2 id="carousel-title" className="text-xl font-black text-neutral-900">{title}</h2>
        <div className="flex gap-2 pointer-coarse:hidden">{/* Touch users swipe; arrows are for mouse and keyboard. */}
          <button className="btn-ghost w-10 p-0 text-lg" onClick={() => scroll(-1)} aria-label="Scroll back">‹</button>
          <button className="btn-ghost w-10 p-0 text-lg" onClick={() => scroll(1)} aria-label="Scroll forward">›</button>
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
