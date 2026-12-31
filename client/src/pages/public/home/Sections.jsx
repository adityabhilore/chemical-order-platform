// Home page sections (restyled in Phase 8). "Why choose us" cards are written by the team
// in Admin > Site content. Until they add some, true statements about how ordering works
// are shown instead: the website never makes claims about quality or delivery on its own.
import { ArrowRight, Mail, MessageCircle, Phone } from 'lucide-react';
import { BlogCard, BlogCardSkeleton } from '../../../components/content/BlogCard.jsx';
import { Container } from '../../../components/layout/Container.jsx';
import { SectionHeading } from '../../../components/storefront/SectionHeading.jsx';
import { ButtonLink, LoadingRegion, buttonStyles } from '../../../components/ui';
import { useApiQuery } from '../../../hooks/useApiQuery.js';
import { cn } from '../../../lib/cn.js';
import { formatPhone } from '../../../lib/format.js';
import { highlightIcon } from '../../../site/highlightIcons.js';
import { useSite } from '../../../site/site-context.js';
import { FEATURES, STEPS } from './content.js';
import { telHref } from '../../../site/socialLinks.js';

/** "Why choose us": the team's own cards, or how ordering works until there are some. */
export function Highlights() {
  const { settings, brandName } = useSite();
  const custom = settings?.highlights ?? [];
  const cards = custom.length
    ? custom.map((item) => ({ ...item, Icon: highlightIcon(item.icon) }))
    : FEATURES.map(({ icon, ...item }) => ({ ...item, Icon: icon }));

  return (
    <section
      aria-labelledby="highlights-title"
      className="relative isolate bg-primary-900 py-12 sm:py-24"
    >
      <div
        aria-hidden="true"
        className="absolute top-0 right-0 -z-10 size-96 rounded-full bg-accent-500/10 blur-3xl"
      />
      <Container>
        <SectionHeading
          id="highlights-title"
          tone="dark"
          eyebrow={custom.length ? `Why ${brandName}` : 'For business buyers'}
          title={custom.length ? 'Why businesses choose us' : 'Ordering made simple'}
          align="center"
        />
        {/* Phones: compact rows (icon beside the text); from 640 px: cards */}
        <ul className="mt-8 grid gap-3 sm:mt-12 sm:grid-cols-2 sm:gap-5 lg:grid-cols-3">
          {cards.map(({ Icon, ...item }, index) => {
            return (
              <li
                key={`${item.title}-${index}`}
                className="flex gap-4 rounded-2xl border border-white/10 bg-white/5 p-4 transition-colors hover:bg-white/8 sm:block sm:p-7"
              >
                <span className="grid size-10 shrink-0 place-items-center rounded-full bg-accent-300 text-neutral-950 sm:size-12">
                  <Icon className="size-5" aria-hidden="true" />
                </span>
                <div className="min-w-0">
                  <h3 className="font-display text-lg font-semibold text-white sm:mt-6 sm:text-xl">
                    {item.title}
                  </h3>
                  <p className="mt-1 text-sm leading-relaxed text-neutral-200 sm:mt-3">
                    {item.text}
                  </p>
                </div>
              </li>
            );
          })}
        </ul>
      </Container>
    </section>
  );
}

export function HowItWorks() {
  return (
    <section aria-labelledby="how-title" className="py-12 sm:py-24">
      <Container>
        <SectionHeading
          id="how-title"
          eyebrow="How ordering works"
          title="Three simple steps"
          text="An order request is not a payment or a final order: it starts a conversation with our team."
          align="center"
        />
        <ol className="mt-8 grid gap-3 sm:mt-12 md:grid-cols-3 md:gap-6">
          {STEPS.map(({ icon: Icon, title, text }, index) => (
            <li
              key={title}
              className="relative flex gap-4 rounded-2xl border border-neutral-200 bg-white p-4 md:block md:p-7"
            >
              <span
                aria-hidden="true"
                className="absolute top-4 right-4 font-display text-3xl leading-none font-semibold text-neutral-200 md:top-5 md:right-6 md:text-6xl"
              >
                {index + 1}
              </span>
              <span className="grid size-10 shrink-0 place-items-center rounded-full bg-primary-50 text-primary-700 ring-1 ring-primary-100 md:size-12">
                <Icon className="size-5" aria-hidden="true" />
              </span>
              <div className="min-w-0">
                <h3 className="pr-8 text-base font-semibold text-neutral-900 md:mt-6 md:pr-0 md:text-lg">
                  <span className="sr-only">Step {index + 1}: </span>
                  {title}
                </h3>
                <p className="mt-1 text-sm leading-relaxed text-neutral-600 md:mt-2">{text}</p>
              </div>
            </li>
          ))}
        </ol>
      </Container>
    </section>
  );
}

const BLOG_TEASER_COUNT = 3;
const ARTICLE_GRIDS = { 2: 'md:grid-cols-2', 3: 'md:grid-cols-3' }; // 1 = one wide card

/** Latest articles. Hidden when nothing is published (or the blog cannot be loaded). */
export function LatestArticles() {
  const { data, error } = useApiQuery(`/blog?pageSize=${BLOG_TEASER_COUNT}`);
  if (error || (data && data.items.length === 0)) return null;

  return (
    <section
      aria-labelledby="articles-title"
      className="border-t border-neutral-200 bg-neutral-50 py-12 sm:py-24"
    >
      <Container>
        <SectionHeading
          id="articles-title"
          eyebrow="From the blog"
          title="Guides and updates"
          linkTo="/blog"
          linkLabel="All articles"
        />
        {!data ? (
          <LoadingRegion label="Loading articles…" className="mt-10 grid gap-6 md:grid-cols-3">
            {Array.from({ length: BLOG_TEASER_COUNT }, (_, index) => (
              <BlogCardSkeleton key={index} />
            ))}
          </LoadingRegion>
        ) : (
          <ul className={cn('mt-8 grid gap-6 sm:mt-10', ARTICLE_GRIDS[data.items.length])}>
            {data.items.map((post) => (
              <li key={post.id} className="min-w-0">
                <BlogCard post={post} wide={data.items.length === 1} />
              </li>
            ))}
          </ul>
        )}
      </Container>
    </section>
  );
}

/** Closing band: talk to the team (WhatsApp, phone, email or the contact form). */
export function ContactBand() {
  const { settings, brandName, whatsappLink } = useSite();
  const whatsapp = whatsappLink(`Hello ${brandName}, I would like help choosing a product.`);
  const phone = settings?.phone;

  return (
    <section aria-labelledby="contact-band-title" className="py-12 sm:py-24">
      <Container>
        <div className="relative isolate overflow-hidden rounded-3xl bg-ink-950 px-6 py-12 sm:px-12 lg:flex lg:items-center lg:justify-between lg:gap-12 lg:px-16 lg:py-16">
          <div
            aria-hidden="true"
            className="absolute -top-24 -right-24 -z-10 size-80 rounded-full bg-accent-500/20 blur-3xl"
          />
          <div
            aria-hidden="true"
            className="absolute -bottom-32 -left-20 -z-10 size-80 rounded-full bg-primary-500/25 blur-3xl"
          />
          <div className="max-w-xl">
            <p className="text-xs font-semibold tracking-[0.2em] text-accent-300 uppercase">
              Need help choosing?
            </p>
            <h2
              id="contact-band-title"
              className="mt-3 font-display text-3xl leading-tight font-semibold text-white sm:text-4xl"
            >
              Talk to our team about your requirement
            </h2>
            <p className="mt-4 text-neutral-300">
              Tell us the product, grade and quantity you need. We reply with price, availability
              and delivery details.
            </p>
            {(phone || settings?.email) && (
              <ul className="mt-6 flex flex-wrap gap-x-6 gap-y-2 text-sm text-neutral-200">
                {phone && (
                  <li className="flex items-center gap-2">
                    <Phone className="size-4 text-accent-300" aria-hidden="true" />
                    <a href={telHref(phone)} className="rounded hover:text-white">
                      {formatPhone(phone)}
                    </a>
                  </li>
                )}
                {settings?.email && (
                  <li className="flex items-center gap-2">
                    <Mail className="size-4 text-accent-300" aria-hidden="true" />
                    <a href={`mailto:${settings.email}`} className="rounded hover:text-white">
                      {settings.email}
                    </a>
                  </li>
                )}
              </ul>
            )}
          </div>
          <div className="mt-8 flex shrink-0 flex-col gap-3 sm:flex-row lg:mt-0 lg:flex-col xl:flex-row">
            {whatsapp && (
              <a
                href={whatsapp}
                target="_blank"
                rel="noopener noreferrer"
                className={buttonStyles({ variant: 'inverse', size: 'lg' })}
              >
                <MessageCircle className="size-5" aria-hidden="true" />
                Chat on WhatsApp
                <span className="sr-only"> (opens in a new tab)</span>
              </a>
            )}
            <ButtonLink to="/contact" variant="outline-inverse" size="lg" rightIcon={ArrowRight}>
              Send an enquiry
            </ButtonLink>
          </div>
        </div>
      </Container>
    </section>
  );
}
