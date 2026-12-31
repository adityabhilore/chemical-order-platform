// The brand mark: the logo image uploaded in Admin > Site content, or (until one is
// uploaded) a tile with the first letters + the brand name. Both come from one setting
// (decision D-062), so renaming the brand later changes it everywhere.
import { Link } from 'react-router';
import { cn } from '../../lib/cn.js';
import { imageUrl } from '../../lib/cloudinary.js';
import { useSite } from '../../site/site-context.js';

export function Logo({ to = '/', tone = 'dark', suffix, className, showImage = true }) {
  const { brandName, settings } = useSite();
  const onDark = tone === 'light';
  const logoUrl = showImage && !onDark ? settings?.logoUrl : null;

  return (
    <Link to={to} className={cn('inline-flex min-w-0 items-center gap-2.5 rounded-lg', className)}>
      {logoUrl ? (
        <img
          src={imageUrl(logoUrl, { height: 80 })}
          alt=""
          className="h-9 w-auto max-w-40 object-contain"
        />
      ) : (
        <span
          aria-hidden="true"
          className={cn(
            'grid size-8 shrink-0 place-items-center rounded-lg text-sm font-bold',
            onDark ? 'bg-white text-primary-800' : 'bg-primary-700 text-white',
          )}
        >
          {brandName.slice(0, 2)}
        </span>
      )}
      <span
        className={cn(
          'brand-wordmark truncate text-lg font-semibold tracking-tight',
          onDark ? 'text-white' : 'text-neutral-950',
        )}
      >
        {brandName}
      </span>
      {/* Announced as "<brand> home"; with a suffix the visible "<brand> Admin" is the name */}
      {!suffix && <span className="sr-only"> home</span>}
      {suffix && ' '}
      {suffix && (
        <span
          className={cn(
            'rounded-md px-1.5 py-0.5 text-xs font-medium',
            onDark ? 'bg-white/10 text-neutral-200' : 'bg-primary-50 text-primary-700',
          )}
        >
          {suffix}
        </span>
      )}
    </Link>
  );
}
