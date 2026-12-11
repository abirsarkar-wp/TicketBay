import { useState } from 'react';

// Flat category colours (white text passes WCAG AA on each). Full class names so Tailwind finds them.
export const CATEGORY_STYLES = {
  concert: { bg: 'bg-violet-700', text: 'text-violet-700', icon: '🎸' },
  conference: { bg: 'bg-sky-700', text: 'text-sky-700', icon: '🎤' },
  sports: { bg: 'bg-emerald-700', text: 'text-emerald-700', icon: '🏟️' },
  theatre: { bg: 'bg-amber-700', text: 'text-amber-700', icon: '🎭' },
};
export const categoryStyle = (category) => CATEGORY_STYLES[category] ?? CATEGORY_STYLES.concert;

export const isVideoUrl = (url) => /\.(mp4|webm)(\?|#|$)/i.test(url ?? '');

/**
 * The event's poster: an image, a muted looping video (.mp4/.webm), or a flat category-coloured
 * poster when there is none or it fails to load. Decorative: the event name is always printed next to it.
 */
export default function Poster({ event, className = '', showName = true }) {
  const [failedUrl, setFailedUrl] = useState(null);
  const style = categoryStyle(event.category);

  if (isVideoUrl(event.posterUrl) && event.posterUrl !== failedUrl) {
    return (
      <video
        src={event.posterUrl}
        aria-hidden="true"
        muted
        loop
        playsInline
        autoPlay={!matchMedia('(prefers-reduced-motion: reduce)').matches}
        preload="metadata"
        onError={() => setFailedUrl(event.posterUrl)}
        className={`bg-neutral-900 object-cover ${className}`}
      />
    );
  }
  if (event.posterUrl && event.posterUrl !== failedUrl) {
    return (
      <img
        src={event.posterUrl}
        alt=""
        loading="lazy"
        onError={() => setFailedUrl(event.posterUrl)}
        className={`bg-neutral-200 object-cover ${className}`}
      />
    );
  }
  return (
    <div aria-hidden="true" className={`flex flex-col justify-between p-4 text-white ${style.bg} ${className}`}>
      <span className="text-4xl">{style.icon}</span>
      {showName && <span className="line-clamp-4 text-xl leading-tight font-black uppercase">{event.name}</span>}
    </div>
  );
}
