import { cn } from '../../lib/cn.js';

const TONES = {
  neutral: 'bg-neutral-100 text-neutral-700 ring-neutral-200',
  primary: 'bg-primary-50 text-primary-800 ring-primary-200',
  accent: 'bg-accent-50 text-accent-800 ring-accent-200',
  success: 'bg-success-50 text-success-800 ring-success-200',
  warning: 'bg-warning-50 text-warning-800 ring-warning-200',
  danger: 'bg-danger-50 text-danger-800 ring-danger-200',
};

const DOTS = {
  neutral: 'bg-neutral-500',
  primary: 'bg-primary-600',
  accent: 'bg-accent-600',
  success: 'bg-success-600',
  warning: 'bg-warning-500',
  danger: 'bg-danger-600',
};

/**
 * Small status label: <Badge tone="success" dot>In stock</Badge>
 * wrap: the label may break onto two lines (narrow places such as phone cards).
 */
export function Badge({
  tone = 'neutral',
  dot = false,
  icon: Icon,
  wrap = false,
  className,
  children,
}) {
  return (
    <span
      className={cn(
        'inline-flex font-sans items-center gap-1.5 rounded-full px-2.5 py-0.5 text-xs font-medium ring-1 ring-inset',
        wrap ? 'whitespace-normal' : 'whitespace-nowrap',
        TONES[tone],
        className,
      )}
    >
      {dot && (
        <span className={cn('size-1.5 shrink-0 rounded-full', DOTS[tone])} aria-hidden="true" />
      )}
      {Icon && <Icon className="size-3.5" aria-hidden="true" />}
      {children}
    </span>
  );
}
