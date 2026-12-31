import { cn } from '../../lib/cn.js';

const VARIANTS = {
  ghost: 'text-neutral-600 hover:bg-neutral-100 hover:text-neutral-900',
  secondary: 'border border-neutral-200 bg-white text-neutral-700 shadow-xs hover:bg-neutral-50',
  inverse: 'text-white/80 hover:bg-white/10 hover:text-white',
  danger: 'text-danger-700 hover:bg-danger-50',
};

const SIZES = { sm: 'size-8', md: 'size-10' };

/**
 * Icon-only button. `label` is REQUIRED: screen readers read it instead of the icon.
 * <IconButton icon={X} label="Close dialog" onClick={close} />
 */
export function IconButton({
  icon: Icon,
  label,
  variant = 'ghost',
  size = 'md',
  type = 'button',
  className,
  ...props
}) {
  return (
    <button
      type={type}
      aria-label={label}
      className={cn(
        'inline-flex shrink-0 items-center justify-center rounded-xl transition-colors duration-150',
        'disabled:cursor-not-allowed disabled:opacity-60',
        VARIANTS[variant],
        SIZES[size],
        className,
      )}
      {...props}
    >
      <Icon className="size-5" aria-hidden="true" />
    </button>
  );
}
