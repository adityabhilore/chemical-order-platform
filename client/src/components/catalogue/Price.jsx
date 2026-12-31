import { cn } from '../../lib/cn.js';
import { formatINR } from '../../lib/format.js';

/**
 * Shows a variant's price, or "Request a Quote" when it is not confirmed (business rule 4).
 * <Price priceStatus="CONFIRMED" price="1250.50" />  -> ₹1,250.50 per pack
 * <Price priceStatus="ON_REQUEST" />                 -> Request a Quote
 */
export function Price({ priceStatus, price, size = 'md', showUnit = true, className }) {
  const confirmed = priceStatus === 'CONFIRMED' && price !== null && price !== undefined;

  if (!confirmed) {
    return (
      <span className={cn('font-semibold text-accent-700', size === 'lg' && 'text-lg', className)}>
        Request a Quote
      </span>
    );
  }

  return (
    <span className={cn('inline-flex items-baseline gap-1', className)}>
      <span
        className={cn(
          'font-semibold text-neutral-900 tabular-nums',
          size === 'lg' ? 'text-2xl' : 'text-base',
        )}
      >
        {formatINR(price)}
      </span>
      {showUnit && <span className="text-xs text-neutral-600">per pack</span>}
    </span>
  );
}
