import Poster, { reducedMotion } from './Poster.jsx';

// Free demo media (Pexels photos, Mixkit videos; credits in the README).
const px = (id) => `https://images.pexels.com/photos/${id}/pexels-photo-${id}.jpeg?auto=compress&cs=tinysrgb&w=900`;
// 360p for card-sized slots (about 5x smaller than 720p); only the full-screen hero uses 720p.
const mx = (id, height = 360) => `https://assets.mixkit.co/videos/${id}/${id}-${height}.mp4`;

// Coldplay's own upload; youtube-nocookie sets no tracking cookies until the visitor presses play.
const FEATURED_VIDEO = { id: 'Fpn1imb9qZg', title: 'Coldplay - A Sky Full Of Stars (Live at River Plate)' };

// Every perk here is true of this app's booking flow; no promo codes exist, so none are advertised.
const OFFERS = [
  'Zero booking fees',
  'Free cancellation until showtime',
  'Your price is locked the moment you book',
  'Live seat counts, no surprises',
  'Instant confirmation',
  'Concerts · Sports · Theatre · Conferences',
];

const WALL = [
  { category: 'concert', name: 'Concert crowd', posterUrl: mx(14115) },
  { category: 'sports', name: 'Cricket', posterUrl: px(31852382) },
  { category: 'theatre', name: 'Bharatanatyam', posterUrl: px(36121661) },
  { category: 'concert', name: 'Saxophone', posterUrl: px(756507) },
  { category: 'sports', name: 'Football', posterUrl: mx(4576) },
  { category: 'conference', name: 'Conference', posterUrl: px(35335992) },
  { category: 'concert', name: 'Festival lights', posterUrl: px(30169356) },
  { category: 'theatre', name: 'Kathakali', posterUrl: px(29451109) },
  { category: 'sports', name: 'Marathon', posterUrl: mx(15687) },
  { category: 'concert', name: 'Band on stage', posterUrl: px(154147) },
  { category: 'sports', name: 'Badminton', posterUrl: px(8796050) },
  { category: 'theatre', name: 'Stand-up', posterUrl: px(10078868) },
];

const CATEGORY_TILES = [
  { category: 'concert', name: 'Concerts', blurb: 'Stadium pop, jazz clubs, EDM on the beach', posterUrl: mx(14084), gallery: [px(30433578), mx(4187), px(9418651)] },
  { category: 'sports', name: 'Sports', blurb: 'Derbies, T20 nights, marathons, badminton', posterUrl: mx(43481), gallery: [px(31852382), px(18516620), mx(15687)] },
  { category: 'theatre', name: 'Theatre & dance', blurb: 'Shakespeare, Kathakali, stand-up', posterUrl: px(4722571), gallery: [px(36121661), px(29451109), px(10063045)] },
  { category: 'conference', name: 'Conferences', blurb: 'AI, startups, fintech, developers', posterUrl: px(35335992), gallery: [mx(13192), px(22669860)] },
];

/** Public front page shown before sign-in. Every call to action opens the login or registration form. */
export default function Landing({ onAuth }) {
  const still = reducedMotion();

  return (
    <div className="min-h-screen bg-neutral-950 text-white">
      {/* Hero: looping crowd video behind, the featured live performance in a real player beside the pitch. */}
      <section className="relative isolate flex min-h-[100svh] flex-col overflow-hidden">
        {still
          ? <img src={px(30433578)} alt="" className="absolute inset-0 -z-10 h-full w-full object-cover" />
          : <video src={mx(14084, 720)} poster={px(30433578)} autoPlay muted loop playsInline aria-hidden="true" className="absolute inset-0 -z-10 h-full w-full object-cover" />}
        <div aria-hidden="true" className="absolute inset-0 -z-10 bg-gradient-to-r from-black via-black/85 to-black/40" />

        <header className="mx-auto flex w-full max-w-[96rem] items-center gap-3 px-4 py-4 sm:px-8">
          <span className="text-xl font-black tracking-tight"><span className="text-rose-500">Ticket</span>Bay</span>
          <nav className="ml-auto flex gap-2">
            <button className="btn text-white hover:bg-white/10" onClick={() => onAuth('login')}>Log in</button>
            <button className="btn-primary" onClick={() => onAuth('register')}>Sign up</button>
          </nav>
        </header>

        <div className="mx-auto grid w-full max-w-[96rem] flex-1 items-center gap-10 px-4 py-10 sm:px-8 lg:grid-cols-[1.1fr_1fr]">
          <div>
            <p className="mb-4 inline-block rounded-full bg-rose-600 px-3 py-1 text-xs font-black tracking-widest uppercase">Live across India</p>
            <h1 className="text-5xl leading-[0.95] font-black tracking-tight uppercase sm:text-7xl xl:text-8xl">
              Live music.<br />Real moments.<br /><span className="text-rose-500">One tap away.</span>
            </h1>
            <p className="mt-6 max-w-xl text-lg text-neutral-300">
              Concerts, sports, theatre and conferences from Kochi to Shillong. Find a show, pick your seats, done.
            </p>
            <div className="mt-8 flex flex-wrap gap-3">
              <button className="btn-primary px-6 py-3 text-base" onClick={() => onAuth('register')}>Get started, it's free</button>
              <button className="btn border border-white/40 px-6 py-3 text-base text-white hover:bg-white/10" onClick={() => onAuth('login')}>I have an account</button>
            </div>
          </div>

          <figure>
            <div className="aspect-video overflow-hidden rounded-lg bg-black shadow-2xl ring-1 ring-white/15">
              <iframe
                className="h-full w-full"
                src={`https://www.youtube-nocookie.com/embed/${FEATURED_VIDEO.id}?autoplay=${still ? 0 : 1}&mute=1&loop=1&playlist=${FEATURED_VIDEO.id}&playsinline=1&rel=0`}
                title={FEATURED_VIDEO.title}
                allow="autoplay; encrypted-media; picture-in-picture; fullscreen"
                referrerPolicy="strict-origin-when-cross-origin"
                loading="lazy"
              />
            </div>
            <figcaption className="mt-3 flex items-center gap-2 text-sm text-neutral-300">
              <span aria-hidden="true" className="h-2 w-2 animate-pulse rounded-full bg-rose-500 motion-reduce:animate-none" />
              Now playing: {FEATURED_VIDEO.title}
            </figcaption>
          </figure>
        </div>
      </section>

      {/* Offers ticker */}
      <div className="overflow-hidden bg-rose-600 py-3" role="region" aria-label="Offers">
        <ul className="flex w-max animate-marquee gap-10 pr-10 text-lg font-black tracking-wide whitespace-nowrap uppercase motion-reduce:animate-none">
          {[...OFFERS, ...OFFERS].map((offer, i) => (
            <li key={i} aria-hidden={i >= OFFERS.length || undefined} className="flex items-center gap-10">
              {offer} <span aria-hidden="true" className="text-neutral-950">✦</span>
            </li>
          ))}
        </ul>
      </div>

      {/* Poster wall: endless strip of event photos and videos */}
      <section aria-label="Events on TicketBay" className="overflow-hidden py-10">
        <div className="flex w-max animate-marquee gap-4 pr-4 [animation-duration:60s] hover:[animation-play-state:paused] motion-reduce:animate-none">
          {[...WALL, ...WALL].map((item, i) => (
            <Poster key={i} event={item} showName={false} className="aspect-[2/3] w-40 shrink-0 rounded-lg sm:w-56" />
          ))}
        </div>
      </section>

      {/* Categories */}
      <section className="mx-auto max-w-[96rem] px-4 pb-16 sm:px-8">
        <h2 className="mb-6 text-3xl font-black tracking-tight uppercase sm:text-5xl">Pick your <span className="text-rose-500">vibe</span></h2>
        <div className="grid gap-4 sm:grid-cols-2 xl:grid-cols-4">
          {CATEGORY_TILES.map((tile) => (
            <button
              key={tile.category}
              onClick={() => onAuth('register')}
              className="group relative overflow-hidden rounded-lg text-left focus-visible:ring-2 focus-visible:ring-rose-500 focus-visible:outline-none"
            >
              <Poster event={tile} showName={false} className="aspect-[4/5] w-full transition duration-500 group-hover:scale-105 motion-reduce:transition-none" />
              <span className="absolute inset-x-0 bottom-0 bg-gradient-to-t from-black via-black/70 to-transparent p-5 pt-16">
                <span className="block text-2xl font-black uppercase">{tile.name}</span>
                <span className="block text-sm text-neutral-300">{tile.blurb}</span>
                <span className="mt-2 block text-sm font-bold text-rose-400">Explore →</span>
              </span>
            </button>
          ))}
        </div>
      </section>

      {/* Closing call to action */}
      <section className="bg-rose-600">
        <div className="mx-auto flex max-w-[96rem] flex-col items-start gap-6 px-4 py-14 sm:px-8 md:flex-row md:items-center md:justify-between">
          <h2 className="text-4xl leading-none font-black tracking-tight uppercase sm:text-6xl">Your next night out<br />starts here.</h2>
          <div className="flex flex-wrap gap-3">
            <button className="btn bg-neutral-950 px-6 py-3 text-base text-white hover:bg-black" onClick={() => onAuth('register')}>Create free account</button>
            <button className="btn border-2 border-neutral-950 px-6 py-3 text-base text-neutral-950 hover:bg-neutral-950 hover:text-white" onClick={() => onAuth('login')}>Log in</button>
          </div>
        </div>
      </section>

      <footer className="mx-auto max-w-[96rem] px-4 py-8 text-xs text-neutral-500 sm:px-8">
        Photos: Pexels · Videos: Mixkit · Featured performance embedded from Coldplay's YouTube channel. TicketBay is a demo app, not affiliated with any artist.
      </footer>
    </div>
  );
}
