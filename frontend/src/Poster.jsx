import { useEffect, useRef, useState } from 'react';

// Flat category colours: white text passes WCAG AA on each bg; the text shades are for dark surfaces. Full class names so Tailwind finds them.
export const CATEGORY_STYLES = {
  concert: { bg: 'bg-violet-700', text: 'text-violet-400', icon: '🎸' },
  conference: { bg: 'bg-sky-700', text: 'text-sky-400', icon: '🎤' },
  sports: { bg: 'bg-emerald-700', text: 'text-emerald-400', icon: '🏟️' },
  theatre: { bg: 'bg-amber-700', text: 'text-amber-400', icon: '🎭' },
};
export const categoryStyle = (category) => CATEGORY_STYLES[category] ?? CATEGORY_STYLES.concert;

export const isVideoUrl = (url) => /\.(mp4|webm)(\?|#|$)/i.test(url ?? '');
export const reducedMotion = () => matchMedia('(prefers-reduced-motion: reduce)').matches;

const SLIDE_MS = 4000;

/**
 * The event's poster. With a gallery it becomes a slideshow of the poster plus every gallery item,
 * sliding in an endless loop. Decorative: the event name is always printed next to it.
 */
export default function Poster({ event, className = '', showName = true }) {
  const urls = [event.posterUrl, ...(event.gallery ?? [])].filter(Boolean);
  if (urls.length < 2) return <Media url={urls[0]} event={event} showName={showName} active className={className} />;
  return <Slideshow urls={urls} event={event} showName={showName} className={className} />;
}

function Slideshow({ urls, event, showName, className }) {
  // Slides are urls + a copy of the first; after sliding onto the copy we jump back to 0 unanimated.
  const [index, setIndex] = useState(0);
  const [animate, setAnimate] = useState(true);

  useEffect(() => {
    if (reducedMotion()) return;
    let timer;
    // Random start so a grid of posters does not all slide at the same moment.
    const start = setTimeout(() => {
      timer = setInterval(() => {
        if (document.hidden) return;
        setAnimate(true);
        setIndex((i) => Math.min(i + 1, urls.length));
      }, SLIDE_MS);
    }, Math.random() * SLIDE_MS);
    return () => { clearTimeout(start); clearInterval(timer); };
  }, [urls.length]);

  const onTransitionEnd = () => {
    if (index === urls.length) {
      setAnimate(false);
      setIndex(0);
    }
  };
  const current = index % urls.length;

  return (
    <div className={`relative overflow-hidden ${className}`}>
      <div
        className={`flex h-full ${animate ? 'transition-transform duration-700 ease-in-out' : ''}`}
        style={{ transform: `translateX(-${index * 100}%)` }}
        onTransitionEnd={onTransitionEnd}
      >
        {[...urls, urls[0]].map((url, i) => (
          <Media key={i} url={url} event={event} showName={showName} active={i % urls.length === current}
            className="h-full w-full shrink-0" />
        ))}
      </div>
      <div aria-hidden="true" className="absolute inset-x-0 top-2 flex justify-center gap-1">
        {urls.map((url, i) => (
          <span key={i} className={`h-1.5 rounded-full shadow transition-all ${i === current ? 'w-4 bg-white' : 'w-1.5 bg-white/60'}`} />
        ))}
      </div>
    </div>
  );
}

/** One image or muted looping video; videos play only while their slide is showing. Falls back to a flat poster. */
function Media({ url, event, showName, active, className }) {
  const [failedUrl, setFailedUrl] = useState(null);
  const video = useRef(null);
  const isVideo = isVideoUrl(url);

  useEffect(() => {
    if (!video.current) return;
    if (active && !reducedMotion()) video.current.play().catch(() => {}); // autoplay can be refused; the first frame still shows
    else video.current.pause();
  }, [active, isVideo]);

  if (url && url !== failedUrl && isVideo) {
    return (
      // autoPlay covers the first showing (a play() call at mount gets refused); the effect handles later slides.
      <video ref={video} src={url} aria-hidden="true" muted loop playsInline preload="metadata"
        autoPlay={active && !reducedMotion()}
        onError={() => setFailedUrl(url)} className={`bg-neutral-900 object-cover ${className}`} />
    );
  }
  if (url && url !== failedUrl) {
    return (
      <img src={url} alt="" loading="lazy" onError={() => setFailedUrl(url)}
        className={`bg-neutral-200 object-cover ${className}`} />
    );
  }
  const style = categoryStyle(event.category);
  return (
    <div aria-hidden="true" className={`flex flex-col justify-between p-4 text-white ${style.bg} ${className}`}>
      <span className="text-4xl">{style.icon}</span>
      {showName && <span className="line-clamp-4 text-xl leading-tight font-black uppercase">{event.name}</span>}
    </div>
  );
}
