import { useEffect, useRef, useState } from 'react';
import { reducedMotion } from './Poster.jsx';

// Each clip plays its best part. start/end come from YouTube's "most replayed" graph (the 40 s with the
// most replays), except where noted. All are the uploaders' own videos and allow embedding.
const CLIPS = [
  { id: 'Fpn1imb9qZg', title: 'Coldplay - A Sky Full Of Stars (Live at River Plate)', start: 165, end: 205 },
  // The whole video is that over (no replay data); it also starts in ~1 s here, mid-video seeks took 3-6 s.
  { id: 'IoI4ldRV4Ec', title: 'KKR need 21 runs off 6 balls: Rinku Singh, last over', start: 0, end: 113 },
  { id: '28Lj4qt3lCc', title: 'The 1975 - About You (Live from Madison Square Garden)', start: 171, end: 211 },
  { id: '_KG3-eXb40M', title: 'Football in 4K: best of the match', start: 300, end: 340 }, // no replay data: a stretch mid-reel
  { id: 'KKnhgkmV7k8', title: 'Printing Engineering: stand-up comedy by Samay Raina', start: 16, end: 56 },
  { id: 'WyhCZ6dSFew', title: 'The Weeknd - Sao Paulo (Live from iHeart Music Festival 2024)', start: 137, end: 177 },
  { id: 'XR-J9PGRBxU', title: 'ASFA Conference 2022 highlights', start: 65, end: 105 },
];

let youTubeApi;
const loadYouTubeApi = () => (youTubeApi ??= new Promise((resolve) => {
  window.onYouTubeIframeAPIReady = () => resolve(window.YT);
  const script = document.createElement('script');
  script.src = 'https://www.youtube.com/iframe_api';
  document.head.append(script);
}));

/**
 * Hero video reel: plays each clip's best part, then slides left to the next, in an endless loop.
 * The YouTube player itself stays unobscured (their terms); arrows sit below it.
 * Slides are [last, ...clips, first]: after sliding onto a copy at either end we jump to the real one unanimated.
 */
export default function VideoReel() {
  const still = reducedMotion();
  const count = CLIPS.length;
  const [pos, setPos] = useState(1);
  const [animate, setAnimate] = useState(false);
  const [playerVisible, setPlayerVisible] = useState(false);
  const current = (pos - 1 + count) % count;
  const host = useRef(null);
  const player = useRef(null);
  const ready = useRef(false);
  const go = useRef(null);
  const figure = useRef(null);

  go.current = (step) => {
    if (still) { setPos((p) => (p - 1 + step + count) % count + 1); return; }
    setPlayerVisible(false);
    setAnimate(true);
    // Clamped to the slides that exist: a second click mid-slide must not run past the end copy.
    setPos((p) => Math.min(Math.max(p + step, 0), count + 1));
  };

  useEffect(() => {
    let cancelled = false;
    loadYouTubeApi().then((YT) => {
      if (cancelled) return;
      const el = document.createElement('div');
      host.current.append(el);
      const { id, start, end } = CLIPS[0];
      player.current = new YT.Player(el, {
        host: 'https://www.youtube-nocookie.com',
        videoId: id,
        width: '100%',
        height: '100%',
        playerVars: { autoplay: still ? 0 : 1, mute: 1, start, end, playsinline: 1, rel: 0 },
        events: {
          onReady: () => { ready.current = true; if (still) setPlayerVisible(true); },
          onStateChange: (e) => {
            if (e.data === YT.PlayerState.PLAYING) setPlayerVisible(true);
            if (e.data === YT.PlayerState.ENDED) go.current(1);
          },
          onError: () => go.current(1), // removed or blocked video: skip it
        },
      });
    });
    return () => { cancelled = true; player.current?.destroy(); ready.current = false; };
  }, [still]);

  useEffect(() => {
    if (!ready.current) return;
    const { id, start, end } = CLIPS[current];
    const clip = { videoId: id, startSeconds: start, endSeconds: end };
    if (still) player.current.cueVideoById(clip);
    else player.current.loadVideoById(clip);
    if (still) setPlayerVisible(true);
  }, [current, still]);

  // The thumbnail stays up until the clip really plays, so a slow start never shows as a black box.
  // If autoplay is refused it never plays: show the player anyway so its play button can be used.
  useEffect(() => {
    if (playerVisible) return;
    const timer = setTimeout(() => setPlayerVisible(true), 10000);
    return () => clearTimeout(timer);
  }, [playerVisible, current]);

  // Paused while scrolled out of view: a playing YouTube player made scrolling the rest of the page stutter.
  useEffect(() => {
    if (still) return;
    const observer = new IntersectionObserver(([entry]) => {
      if (!ready.current) return;
      if (entry.isIntersecting) player.current.playVideo();
      else player.current.pauseVideo();
    });
    observer.observe(figure.current);
    return () => observer.disconnect();
  }, [still]);

  const onSlid = () => {
    setAnimate(false);
    if (pos === count + 1) setPos(1);
    if (pos === 0) setPos(count);
  };

  const slides = [CLIPS[count - 1], ...CLIPS, CLIPS[0]];

  return (
    <figure ref={figure} aria-roledescription="carousel" aria-label="Live event highlights">
      <div className="relative aspect-video overflow-hidden rounded-lg bg-black shadow-2xl ring-1 ring-white/15">
        {/* Thumbnails slide while the player is hidden, so the change reads as a slide to the next video. */}
        <div
          aria-hidden="true"
          className={`flex h-full ${animate ? 'transition-transform duration-700 ease-in-out' : ''}`}
          style={{ transform: `translateX(-${pos * 100}%)` }}
          onTransitionEnd={onSlid}
        >
          {slides.map((clip, i) => (
            <img key={i} src={`https://i.ytimg.com/vi/${clip.id}/hqdefault.jpg`} alt="" className="h-full w-full shrink-0 object-cover" />
          ))}
        </div>
        {!playerVisible && !animate && (
          <span className="absolute bottom-3 left-3 flex items-center gap-2 rounded-full bg-black/70 px-3 py-1 text-xs font-bold text-white">
            <span aria-hidden="true" className="h-3 w-3 animate-spin rounded-full border-2 border-white/30 border-t-white motion-reduce:animate-none" />
            Loading…
          </span>
        )}
        <div ref={host} className={`absolute inset-0 transition-opacity duration-300 ${playerVisible ? 'opacity-100' : 'pointer-events-none opacity-0'}`} />
      </div>
      <figcaption className="mt-3 flex items-center gap-3 text-sm text-neutral-300">
        <button className="btn h-10 w-10 shrink-0 border border-white/30 p-0 text-lg text-white hover:bg-white/10" onClick={() => go.current(-1)} aria-label="Previous video">‹</button>
        <button className="btn h-10 w-10 shrink-0 border border-white/30 p-0 text-lg text-white hover:bg-white/10" onClick={() => go.current(1)} aria-label="Next video">›</button>
        <span className="min-w-0 flex-1">
          <span className="flex items-center gap-2">
            <span aria-hidden="true" className="h-2 w-2 shrink-0 animate-pulse rounded-full bg-rose-500 motion-reduce:animate-none" />
            <span className="truncate">Now playing: {CLIPS[current].title}</span>
          </span>
          <span aria-hidden="true" className="mt-1.5 flex gap-1">
            {CLIPS.map((clip, i) => (
              <span key={clip.id} className={`h-1 rounded-full transition-all ${i === current ? 'w-5 bg-rose-500' : 'w-2 bg-white/40'}`} />
            ))}
          </span>
        </span>
      </figcaption>
    </figure>
  );
}
