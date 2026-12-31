// Class names for buttons, shared by <Button>, <ButtonLink> and anything that must look like a button.
import { cn } from '../../lib/cn.js';

const BASE =
  'inline-flex items-center justify-center gap-2 font-semibold whitespace-nowrap select-none ' +
  'transition-colors duration-150 disabled:cursor-not-allowed disabled:opacity-60 ' +
  'aria-disabled:pointer-events-none aria-disabled:opacity-60';

const VARIANTS = {
  primary: 'bg-primary-600 text-white shadow-sm hover:bg-primary-700',
  accent: 'bg-accent-700 text-white shadow-sm hover:bg-accent-800',
  secondary:
    'border border-neutral-300 bg-white text-neutral-900 shadow-xs hover:border-neutral-400 hover:bg-neutral-50',
  ghost: 'text-neutral-700 hover:bg-neutral-100 hover:text-neutral-900',
  danger: 'bg-danger-700 text-white shadow-sm hover:bg-danger-800',
  // Quiet destructive action (e.g. "Delete" next to other buttons)
  'danger-ghost': 'text-danger-700 hover:bg-danger-50',
  // For strong blue or dark backgrounds
  inverse: 'bg-white text-primary-700 shadow-sm hover:bg-primary-50',
  'outline-inverse': 'border border-white/50 text-white hover:border-white hover:bg-white/10',
  'ghost-inverse': 'text-neutral-300 hover:bg-white/10 hover:text-white',
  link: 'text-primary-700 underline-offset-4 hover:text-primary-800 hover:underline',
};

const SIZES = {
  sm: 'h-8 rounded-lg px-3 text-sm',
  md: 'h-10 rounded-xl px-4 text-sm',
  field: 'h-11 rounded-xl px-5 text-sm', // same height as a form field next to it
  lg: 'h-12 rounded-xl px-6 text-base',
};

/** Class names of a button, for the rare element that must look like one. */
export function buttonStyles({ variant = 'primary', size = 'md', fullWidth, className } = {}) {
  return cn(
    BASE,
    VARIANTS[variant],
    variant === 'link' ? 'h-auto p-0 text-sm' : SIZES[size],
    fullWidth && 'w-full',
    className,
  );
}
