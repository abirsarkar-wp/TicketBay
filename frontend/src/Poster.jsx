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
// Safari has no requestIdleCallback; a short timeout is close enough there.
const whenIdle = window.requestIdleCallback ?? ((fn) => setTimeout(fn, 200));
const cancelIdle = window.cancelIdleCallback ?? clearTimeout;

/** Whether the element in `ref` is on screen or within 400px of it, kept up to date as the page scrolls. */
function useNearScreen() {
  const ref = useRef(null);
  const [near, setNear] = useState(false);
  useEffect(() => {
    const observer = new IntersectionObserver(([entry]) => setNear(entry.isIntersecting), { rootMargin: '400px' });
    observer.observe(ref.current);
    return () => observer.disconnect();
  }, []);
  return [ref, near];
}

/**
 * The event's poster. With a gallery it becomes a slideshow of the poster plus every gallery item,
 * sliding in an endless loop. Decorative: the event name is always printed next to it.
 */
export default function Poster({ event, className = '', showName = true }) {
  const urls = [event.posterUrl, ...(event.gallery ?? [])].filter(Boolean);
  // Off-screen posters run no slide timers, and their videos load later (see Media): a page of 40 cards used to start 57 videos at once.
  const [box, near] = useNearScreen();
  return (
    <div ref={box} className={`relative overflow-hidden ${className}`}>
      {urls.length < 2
        ? <Media url={urls[0]} event={event} showName={showName} active near={near} className="h-full w-full" />
        : <Slideshow urls={urls} event={event} showName={showName} near={near} />}
    </div>
  );
}

function Slideshow({ urls, event, showName, near }) {
  // Slides are urls + a copy of the first; after sliding onto the copy we jump back to 0 unanimated.
  const [index, setIndex] = useState(0);
  const [animate, setAnimate] = useState(true);

  useEffect(() => {
    if (reducedMotion() || !near) return;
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
  }, [urls.length, near]);

  const onTransitionEnd = () => {
    if (index === urls.length) {
      setAnimate(false);
      setIndex(0);
    }
  };
  const current = index % urls.length;

  return (
    <>
      <div
        className={`flex h-full ${animate ? 'transition-transform duration-700 ease-in-out' : ''}`}
        style={{ transform: `translateX(-${index * 100}%)` }}
        onTransitionEnd={onTransitionEnd}
      >
        {[...urls, urls[0]].map((url, i) => (
          <Media key={i} url={url} event={event} showName={showName} active={i % urls.length === current} near={near}
            className="h-full w-full shrink-0" />
        ))}
      </div>
      <div aria-hidden="true" className="absolute inset-x-0 top-2 flex justify-center gap-1">
        {urls.map((url, i) => (
          <span key={i} className={`h-1.5 rounded-full shadow transition-all ${i === current ? 'w-4 bg-white' : 'w-1.5 bg-white/60'}`} />
        ))}
      </div>
    </>
  );
}

/** One image or muted looping video; videos play only while their slide is showing. Falls back to a flat poster. */
function Media({ url, event, showName, active, near, className }) {
  const [failedUrl, setFailedUrl] = useState(null);
  const video = useRef(null);
  const isVideo = isVideoUrl(url);
  // Videos near the screen load first, so they get the bandwidth. The rest warm up a few seconds later, spread out,
  // because starting a video mid-scroll drops frames. Pausing is left to the browser, which already stops off-screen
  // muted videos; pausing them here made scrolling stutter.
  const [seen, setSeen] = useState(false);
  useEffect(() => {
    if (seen) return;
    let idleId;
    const timer = setTimeout(() => { idleId = whenIdle(() => setSeen(true)); }, near ? 0 : 3000 + Math.random() * 3000);
    return () => { clearTimeout(timer); cancelIdle(idleId); };
  }, [near, seen]);
  const playing = active && !reducedMotion();

  useEffect(() => {
    if (!video.current) return;
    if (playing) video.current.play().catch(() => {}); // autoplay can be refused; the first frame still shows
    else video.current.pause();
  }, [playing, seen, isVideo]);

  if (url && url !== failedUrl && isVideo) {
    return (
      // autoPlay covers the first showing (a play() call at mount gets refused); the effect handles later slides.
      <video ref={video} src={seen ? url : undefined} aria-hidden="true" muted loop playsInline preload="metadata"
        autoPlay={playing}
        onError={() => setFailedUrl(url)} className={`bg-neutral-900 object-cover ${className}`} />
    );
  }
  if (url && url !== failedUrl) {
    return (
      <img src={url} alt="" loading="lazy" decoding="async" onError={() => setFailedUrl(url)}
        className={`bg-neutral-900 object-cover ${className}`} />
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
