import { cn } from '../../lib/cn.js';
import { formatINR, formatNumber } from '../../lib/format.js';

/** Totals box for the cart and checkout. All numbers come from the server (rule 6). */
export function OrderSummary({ summary, title = 'Summary', className, children }) {
  return (
    <section
      aria-labelledby="summary-title"
      className={cn('rounded-2xl border border-neutral-200 bg-neutral-50 p-5 sm:p-6', className)}
    >
      <h2 id="summary-title" className="text-lg font-semibold text-neutral-950">
        {title}
      </h2>
      <dl className="mt-4 flex flex-col gap-2 text-sm">
        <div className="flex justify-between gap-4">
          <dt className="text-neutral-600">Items</dt>
          <dd className="text-neutral-900 tabular-nums">
            {formatNumber(summary.lineCount)} ({formatNumber(summary.packCount)} packs)
          </dd>
        </div>
        <div className="flex justify-between gap-4 border-t border-neutral-200 pt-3">
          <dt className="font-medium text-neutral-900">Subtotal of priced items</dt>
          <dd className="text-lg font-semibold text-neutral-950 tabular-nums">
            {formatINR(summary.subtotal)}
          </dd>
        </div>
      </dl>
      {summary.hasUnpricedItems && (
        <p className="mt-2 text-sm text-accent-700">
          Some items are &ldquo;Request a Quote&rdquo;: our team will send their price.
        </p>
      )}
      <p className="mt-2 text-xs text-neutral-600">
        Prices exclude taxes and delivery. This is an order request, not a payment: our team
        confirms the final price and availability with you.
      </p>
      {children && <div className="mt-5 flex flex-col gap-2">{children}</div>}
    </section>
  );
}
