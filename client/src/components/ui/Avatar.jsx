import { cn } from '../../lib/cn.js';

function initials(name = '') {
  const parts = name.trim().split(/\s+/).filter(Boolean);
  const letters = parts.length > 1 ? parts[0][0] + parts[parts.length - 1][0] : parts[0]?.[0];
  return (letters ?? '?').toUpperCase();
}

const SIZES = {
  sm: 'size-8 text-xs',
  md: 'size-9 text-sm',
  lg: 'size-12 text-base',
  xl: 'size-14 text-lg',
};

/** Round badge with the user's initials (decorative: the name is always shown nearby). */
export function Avatar({ name, size = 'md', className }) {
  return (
    <span
      aria-hidden="true"
      className={cn(
        'grid shrink-0 place-items-center rounded-full bg-primary-700 font-semibold text-white',
        SIZES[size],
        className,
      )}
    >
      {initials(name)}
    </span>
  );
}
