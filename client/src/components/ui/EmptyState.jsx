import { Inbox } from 'lucide-react';
import { cn } from '../../lib/cn.js';

/**
 * Shown when a list has no items: icon, short title, helpful next step.
 * titleAs: heading level that fits the page outline (default h3, inside a section with an h2).
 */
export function EmptyState({
  icon: Icon = Inbox,
  title,
  description,
  action,
  titleAs: Title = 'h3',
  className,
}) {
  return (
    <div
      className={cn(
        'flex flex-col items-center justify-center px-6 py-12 text-center sm:py-16',
        className,
      )}
    >
      <div className="grid size-14 place-items-center rounded-2xl bg-linear-to-br from-primary-50 to-accent-50 text-primary-600 ring-1 ring-primary-100">
        <Icon className="size-6" aria-hidden="true" />
      </div>
      <Title className="mt-4 text-base font-semibold text-neutral-900">{title}</Title>
      {description && <p className="mt-1 max-w-sm text-sm text-neutral-600">{description}</p>}
      {action && <div className="mt-5">{action}</div>}
    </div>
  );
}
