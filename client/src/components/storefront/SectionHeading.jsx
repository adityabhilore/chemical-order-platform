import { ArrowRight } from 'lucide-react';
import { Link } from 'react-router';
import { cn } from '../../lib/cn.js';

/** Storefront section heading: small gold eyebrow, serif title, optional text and link. */
export function SectionHeading({
  id,
  eyebrow,
  title,
  text,
  linkTo,
  linkLabel,
  align = 'left',
  tone = 'light',
  as: Heading = 'h2',
  className,
}) {
  const onDark = tone === 'dark';
  const centered = align === 'center';
  return (
    <div
      className={cn(
        'flex flex-wrap items-end justify-between gap-x-8 gap-y-4',
        centered && 'flex-col items-center text-center',
        className,
      )}
    >
      <div className={cn('max-w-2xl', centered && 'mx-auto')}>
        {eyebrow && (
          <p
            className={cn(
              'text-xs font-semibold tracking-[0.2em] uppercase',
              onDark ? 'text-accent-300' : 'text-accent-700',
            )}
          >
            {eyebrow}
          </p>
        )}
        <Heading
          id={id}
          className={cn(
            'mt-3 font-display text-3xl leading-tight font-semibold text-balance sm:text-4xl',
            onDark ? 'text-white' : 'text-neutral-950',
          )}
        >
          {title}
        </Heading>
        {text && (
          <p
            className={cn(
              'mt-4 text-base leading-relaxed sm:text-lg',
              onDark ? 'text-neutral-200' : 'text-neutral-600',
            )}
          >
            {text}
          </p>
        )}
      </div>
      {linkTo && (
        <Link
          to={linkTo}
          className={cn(
            'group inline-flex items-center gap-1.5 rounded-md text-sm font-semibold',
            onDark ? 'text-white hover:text-accent-200' : 'text-primary-700 hover:text-primary-800',
          )}
        >
          {linkLabel}
          <ArrowRight
            className="size-4 transition-transform group-hover:translate-x-0.5"
            aria-hidden="true"
          />
        </Link>
      )}
    </div>
  );
}
