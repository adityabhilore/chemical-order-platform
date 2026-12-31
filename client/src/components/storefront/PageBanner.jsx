import { Container } from '../layout/Container.jsx';
import { Breadcrumbs } from '../ui';

/** Top of a storefront page: breadcrumbs, gold eyebrow, serif title and short text. */
export function PageBanner({ breadcrumbs, eyebrow, title, text, children }) {
  return (
    <section className="relative isolate overflow-hidden border-b border-neutral-200 bg-neutral-50">
      <div
        aria-hidden="true"
        className="absolute -top-32 -right-32 -z-10 size-96 rounded-full bg-accent-100/70 blur-3xl"
      />
      <Container className="py-10 sm:py-14">
        {breadcrumbs && <Breadcrumbs items={breadcrumbs} />}
        {eyebrow && (
          <p className="mt-6 text-xs font-semibold tracking-[0.2em] text-accent-700 uppercase">
            {eyebrow}
          </p>
        )}
        <h1 className="mt-3 max-w-3xl font-display text-4xl leading-tight font-semibold text-balance text-neutral-950 sm:text-5xl">
          {title}
        </h1>
        {text && <p className="mt-4 max-w-2xl text-lg leading-relaxed text-neutral-600">{text}</p>}
        {children}
      </Container>
    </section>
  );
}
