// Home page hero. Title, text and photo come from Admin > Site content (decision D-062).
// Until the team fills them in, true default text about how ordering works is shown and,
// instead of a photo, a decorative panel (no stock photos, no invented claims).
import { useState } from 'react';
import {
  ArrowRight,
  CircleCheck,
  Droplets,
  FlaskConical,
  Leaf,
  MessageCircle,
  Search,
} from 'lucide-react';
import { useNavigate } from 'react-router';
import { Container } from '../../../components/layout/Container.jsx';
import { Button, ButtonLink, buttonStyles } from '../../../components/ui';
import { imageUrl } from '../../../lib/cloudinary.js';
import { cn } from '../../../lib/cn.js';
import { useSite } from '../../../site/site-context.js';
import { DEFAULT_HERO, HERO_POINTS } from './content.js';

function HeroSearch() {
  const navigate = useNavigate();
  const [query, setQuery] = useState('');

  function handleSubmit(event) {
    event.preventDefault();
    const q = query.trim();
    navigate(q ? `/products?q=${encodeURIComponent(q)}` : '/products');
  }

  return (
    <form
      role="search"
      aria-label="Search products"
      onSubmit={handleSubmit}
      className="flex items-center gap-2 rounded-2xl border border-neutral-200 bg-white p-2 shadow-md focus-within:border-primary-600 focus-within:ring-2 focus-within:ring-primary-500"
    >
      <label htmlFor="hero-search" className="sr-only">
        Search the catalogue
      </label>
      <Search className="ml-2 size-5 shrink-0 text-neutral-500" aria-hidden="true" />
      <input
        id="hero-search"
        type="search"
        placeholder="Product name or CAS number"
        value={query}
        onChange={(event) => setQuery(event.target.value)}
        autoComplete="off"
        enterKeyHint="search"
        className="h-11 min-w-0 flex-1 bg-transparent text-base text-neutral-900 placeholder:text-neutral-500 focus:outline-none focus-visible:outline-none"
      />
      <Button type="submit" className="shrink-0">
        Search
      </Button>
    </form>
  );
}

/** Photo uploaded by the team, in an arch frame. */
function HeroPhoto({ url, alt }) {
  return (
    <div className="relative mx-auto w-full max-w-xs lg:mr-0 lg:ml-auto lg:max-w-sm">
      <div
        aria-hidden="true"
        className="absolute -inset-3 -z-10 rounded-t-full rounded-b-4xl border border-accent-300/60"
      />
      <div className="aspect-4/5 overflow-hidden rounded-t-full rounded-b-4xl bg-neutral-100 shadow-xl">
        <img
          src={imageUrl(url, { width: 900 })}
          alt={alt ?? ''}
          fetchPriority="high"
          className="size-full object-cover"
        />
      </div>
    </div>
  );
}

/** Decorative panel shown until a photo is uploaded. */
function HeroArt({ brandName }) {
  return (
    <div
      aria-hidden="true"
      className="relative mx-auto w-full max-w-xs lg:mr-0 lg:ml-auto lg:max-w-sm"
    >
      <div className="absolute -inset-3 -z-10 rounded-t-full rounded-b-4xl border border-accent-300/60" />
      <div className="relative grid aspect-4/5 place-items-center overflow-hidden rounded-t-full rounded-b-4xl bg-linear-to-b from-primary-700 via-primary-800 to-primary-950 shadow-xl">
        <div className="absolute top-1/4 left-1/2 size-72 -translate-x-1/2 rounded-full bg-accent-400/25 blur-3xl" />
        <div className="absolute -bottom-16 -left-10 size-64 rounded-full bg-primary-400/20 blur-3xl" />
        <div className="relative flex flex-col items-center text-center">
          {/* Emblem: a fragrance drop inside two gold rings (medium size, no letters) */}
          <span className="grid size-32 place-items-center rounded-full border border-accent-300/50 p-2">
            <span className="grid size-full place-items-center rounded-full border border-accent-300/80 bg-white/5 backdrop-blur-sm">
              <Droplets className="size-11 text-accent-200" strokeWidth={1.5} />
            </span>
          </span>
          <span className="mt-6 text-xs font-semibold tracking-[0.3em] text-accent-200 uppercase">
            {brandName}
          </span>
          <span className="mt-4 h-px w-16 bg-accent-300/50" />
          <span className="mt-4 flex gap-4 text-primary-200">
            <Leaf className="size-5" strokeWidth={1.5} />
            <FlaskConical className="size-5" strokeWidth={1.5} />
          </span>
        </div>
      </div>
    </div>
  );
}

export function Hero() {
  const { settings, loading, brandName, whatsappLink } = useSite();
  const title = settings?.heroTitle || DEFAULT_HERO.title;
  const subtitle = settings?.heroSubtitle || DEFAULT_HERO.subtitle;
  const whatsapp = whatsappLink(
    `Hello ${brandName}, I would like to know more about your products.`,
  );

  return (
    <section className="relative isolate overflow-hidden bg-neutral-50">
      <div
        aria-hidden="true"
        className="absolute -top-40 -right-40 -z-10 size-[36rem] rounded-full bg-accent-100/70 blur-3xl"
      />
      <div
        aria-hidden="true"
        className="absolute -bottom-48 -left-32 -z-10 size-[30rem] rounded-full bg-primary-100/60 blur-3xl"
      />
      <Container className="grid items-center gap-12 pt-8 pb-14 sm:pt-12 sm:pb-16 lg:grid-cols-[1.2fr_1fr] lg:gap-16 lg:pt-12 lg:pb-20">
        <div className="min-w-0 animate-fade-in">
          <p className="text-xs font-semibold tracking-[0.2em] text-accent-700 uppercase">
            {settings?.tagline || DEFAULT_HERO.eyebrow}
          </p>
          <h1
            className={cn(
              'mt-4 font-display text-4xl leading-[1.1] font-semibold text-balance text-neutral-950 transition-opacity sm:text-5xl lg:text-6xl',
              loading && 'opacity-0',
            )}
          >
            {title}
          </h1>
          <p className="mt-6 max-w-xl text-lg leading-relaxed text-neutral-600">{subtitle}</p>

          <div className="mt-8 max-w-xl">
            <HeroSearch />
          </div>

          <div className="mt-6 flex flex-col gap-3 sm:flex-row">
            <ButtonLink to="/products" size="lg" rightIcon={ArrowRight}>
              Browse products
            </ButtonLink>
            {whatsapp ? (
              <a
                href={whatsapp}
                target="_blank"
                rel="noopener noreferrer"
                className={buttonStyles({ variant: 'secondary', size: 'lg' })}
              >
                <MessageCircle className="size-5 text-primary-600" aria-hidden="true" />
                Chat on WhatsApp
                <span className="sr-only"> (opens in a new tab)</span>
              </a>
            ) : (
              <ButtonLink to="/contact" size="lg" variant="secondary">
                Contact us
              </ButtonLink>
            )}
          </div>

          <ul className="mt-8 flex flex-wrap gap-x-6 gap-y-2 text-sm text-neutral-700">
            {HERO_POINTS.map((point) => (
              <li key={point} className="flex items-center gap-2">
                <CircleCheck className="size-4 text-primary-600" aria-hidden="true" />
                {point}
              </li>
            ))}
          </ul>
        </div>

        <div className="hidden lg:block">
          {settings?.heroImageUrl ? (
            <HeroPhoto url={settings.heroImageUrl} alt={settings.heroImageAlt} />
          ) : (
            <HeroArt brandName={brandName} />
          )}
        </div>
      </Container>
    </section>
  );
}
