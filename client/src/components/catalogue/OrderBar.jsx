import { createPortal } from 'react-dom';
import { formatINR } from '../../lib/format.js';

/**
 * Phones and tablets: bar at the bottom of the product page with the chosen pack, its price
 * and the order button, shown while the button in the price box is off the screen.
 * `slot` is the element at the end of the page it is drawn in; it is sticky, so the bar
 * stops above the footer instead of covering it.
 */
export function OrderBar({ slot, pack, price, error, children }) {
  if (!slot) return null;
  return createPortal(
    <div
      role="region"
      aria-label="Quick order"
      data-order-bar
      className="flex items-center justify-between gap-3 border-t border-neutral-200 bg-white px-4 py-3 shadow-lg sm:px-6"
    >
      <div className="min-w-0 text-sm">
        <p className="truncate font-medium text-neutral-900">{pack}</p>
        {error ? (
          <p className="text-xs text-danger-700">{error}</p>
        ) : price === null ? (
          <p className="font-semibold text-accent-700">Request a Quote</p>
        ) : (
          <p className="text-neutral-600">
            <span className="font-semibold text-neutral-950 tabular-nums">{formatINR(price)}</span>{' '}
            per pack
          </p>
        )}
      </div>
      <div className="shrink-0">{children}</div>
    </div>,
    slot,
  );
}
