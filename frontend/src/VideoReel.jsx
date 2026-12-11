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
 * Two players take turns: while one is on screen, the other loads the next clip and waits paused, so the next
 * clip starts as the slide ends instead of 2-3 s later. The YouTube player itself stays unobscured (their terms);
 * arrows sit below it.
 * Slides are [last, ...clips, first]: after sliding onto a copy at either end we jump to the real one unanimated.
 */
export default function VideoReel() {
  const still = reducedMotion();
  const count = CLIPS.length;
  const [pos, setPos] = useState(1);
  const [animate, setAnimate] = useState(false);
  const [playerVisible, setPlayerVisible] = useState(false);
  const [active, setActive] = useState(0); // which of the two players is on screen
  const current = (pos - 1 + count) % count;
  const hosts = [useRef(null), useRef(null)];
  const slots = useRef([]); // per player: { player, clip (index into CLIPS), ready }
  const activeRef = useRef(0);
  const go = useRef(null);

  go.current = (step) => {
    if (still) { setPos((p) => (p - 1 + step + count) % count + 1); return; }
    setPlayerVisible(false);
    setAnimate(true);
    // Clamped to the slides that exist: a second click mid-slide must not run past the end copy.
    setPos((p) => Math.min(Math.max(p + step, 0), count + 1));
  };

  const clipArgs = (i) => ({ videoId: CLIPS[i].id, startSeconds: CLIPS[i].start, endSeconds: CLIPS[i].end });
  // Loads clip i into a hidden player; it starts playing and pauses itself (onStateChange), buffered and ready.
  const preload = (slot, i) => { slot.clip = i; slot.player.loadVideoById(clipArgs(i)); };

  useEffect(() => {
    let cancelled = false;
    loadYouTubeApi().then((YT) => {
      if (cancelled) return;
      // In reduce-motion mode nothing plays by itself, so there is nothing to load ahead: one player is enough.
      slots.current = (still ? [0] : [0, 1]).map((k) => {
        const el = document.createElement('div');
        hosts[k].current.append(el);
        const slot = { clip: k, ready: false };
        slot.player = new YT.Player(el, {
          host: 'https://www.youtube-nocookie.com',
          videoId: CLIPS[k].id,
          width: '100%',
          height: '100%',
          playerVars: { autoplay: still ? 0 : 1, mute: 1, start: CLIPS[k].start, end: CLIPS[k].end, playsinline: 1, rel: 0 },
          events: {
            onReady: () => { slot.ready = true; if (still) setPlayerVisible(true); },
            onStateChange: (e) => {
              const onScreen = k === activeRef.current;
              if (e.data === YT.PlayerState.PLAYING) { if (onScreen) setPlayerVisible(true); else slot.player.pauseVideo(); }
              if (e.data === YT.PlayerState.ENDED && onScreen) go.current(1);
            },
            // Removed or blocked video: skip it on screen; a hidden one just loads again when its turn comes.
            onError: () => { if (k === activeRef.current) go.current(1); else slot.clip = null; },
          },
        });
        return slot;
      });
    });
    return () => { cancelled = true; slots.current.forEach((slot) => slot.player.destroy()); slots.current = []; };
  }, [still]);

  useEffect(() => {
    const s = slots.current;
    if (!s.length || !s.every((slot) => slot.ready)) return;
    const a = activeRef.current;
    if (s[a].clip === current) return; // already on screen (the first clip)
    if (still) { s[a].clip = current; s[a].player.cueVideoById(clipArgs(current)); setPlayerVisible(true); return; }
    const b = 1 - a;
    if (s[b].clip === current) {
      // Loaded ahead: just swap players and press play.
      activeRef.current = b;
      setActive(b);
      s[b].player.playVideo();
    } else {
      s[a].clip = current;
      s[a].player.loadVideoById(clipArgs(current));
    }
    const hidden = s[1 - activeRef.current];
    const next = (current + 1) % count;
    if (hidden.clip !== next) preload(hidden, next);
    else hidden.player.pauseVideo();
  }, [current, still]);

  // The thumbnail stays up until the clip really plays, so a slow start never shows as a black box.
  // If autoplay is refused it never plays: show the player anyway so its play button can be used.
  useEffect(() => {
    if (playerVisible) return;
    const timer = setTimeout(() => setPlayerVisible(true), 10000);
    return () => clearTimeout(timer);
  }, [playerVisible, current]);

  const onSlid = () => {
    setAnimate(false);
    if (pos === count + 1) setPos(1);
    if (pos === 0) setPos(count);
  };

  const slides = [CLIPS[count - 1], ...CLIPS, CLIPS[0]];

  return (
    <figure aria-roledescription="carousel" aria-label="Live event highlights">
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
        {/* A player loaded ahead may already be playing during the slide: it shows once the slide has ended. */}
        {hosts.map((host, k) => (
          <div key={k} ref={host} className={`absolute inset-0 transition-opacity duration-300 ${playerVisible && !animate && k === active ? 'opacity-100' : 'pointer-events-none opacity-0'}`} />
        ))}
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
