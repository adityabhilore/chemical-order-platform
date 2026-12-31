import { cn } from '../../lib/cn.js';

/**
 * White panel with a crisp border and soft shadow: the basic building block.
 * `interactive` adds a lift-on-hover effect (for clickable cards).
 */
export function Card({ as: Tag = 'div', interactive = false, className, children, ...props }) {
  return (
    <Tag
      className={cn(
        'rounded-2xl border border-neutral-200/80 bg-white shadow-sm',
        interactive &&
          'transition duration-300 ease-out hover:-translate-y-1 hover:border-primary-200 hover:shadow-lg',
        className,
      )}
      {...props}
    >
      {children}
    </Tag>
  );
}

/** Card title row with optional description and actions on the right. */
export function CardHeader({ title, description, actions, as: Heading = 'h2', className }) {
  return (
    <div
      className={cn(
        'flex flex-wrap items-start justify-between gap-3 border-b border-neutral-200 px-5 py-4 sm:px-6',
        className,
      )}
    >
      <div className="min-w-0">
        <Heading className="text-base font-semibold text-neutral-900">{title}</Heading>
        {description && <p className="mt-0.5 text-sm text-neutral-600">{description}</p>}
      </div>
      {actions && <div className="flex shrink-0 items-center gap-2">{actions}</div>}
    </div>
  );
}

export function CardBody({ className, children }) {
  return <div className={cn('px-5 py-5 sm:px-6', className)}>{children}</div>;
}

export function CardFooter({ className, children }) {
  return (
    <div
      className={cn(
        'flex flex-wrap items-center justify-end gap-3 rounded-b-2xl border-t border-neutral-200 bg-neutral-25 px-5 py-4 sm:px-6',
        className,
      )}
    >
      {children}
    </div>
  );
}
