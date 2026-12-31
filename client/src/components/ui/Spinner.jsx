import { LoaderCircle } from 'lucide-react';
import { cn } from '../../lib/cn.js';

/**
 * Spinning loader. Without `label` it is decorative (hidden from screen readers);
 * with `label` it announces itself, e.g. <Spinner label="Loading products" />.
 */
export function Spinner({ label, className }) {
  if (!label) {
    return <LoaderCircle className={cn('size-4 animate-spin', className)} aria-hidden="true" />;
  }
  return (
    <span role="status" className="inline-flex items-center">
      <LoaderCircle className={cn('size-4 animate-spin', className)} aria-hidden="true" />
      <span className="sr-only">{label}</span>
    </span>
  );
}
