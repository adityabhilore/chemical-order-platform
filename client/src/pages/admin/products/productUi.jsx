// Small pieces shared by the admin product screens.
import { PRODUCT_SOURCE_TYPES } from '@bhilore/shared/constants/catalogue';
import { Badge } from '../../../components/ui';
import { formatINR } from '../../../lib/format.js';

const SOURCE_LABELS = Object.fromEntries(
  PRODUCT_SOURCE_TYPES.map((item) => [item.value, item.label]),
);

/** Private label: where the product comes from (never shown to customers). */
export function SourceBadge({ sourceType }) {
  return (
    <Badge tone={sourceType === 'OUR_COMPANY' ? 'primary' : 'accent'}>
      {sourceType === 'OUR_COMPANY' ? 'Our company' : 'Partner'}
      <span className="sr-only"> ({SOURCE_LABELS[sourceType]}, private)</span>
    </Badge>
  );
}

/** "₹1,250.00 – ₹2,400.00", "Request a Quote" or a mix. */
export function PriceRange({ priceFrom, priceTo, hasQuoteOnlyVariants, activeVariantCount }) {
  if (!activeVariantCount) return <span className="text-neutral-500">No active variants</span>;
  const prices =
    priceFrom === null
      ? null
      : priceFrom === priceTo
        ? formatINR(priceFrom)
        : `${formatINR(priceFrom)} – ${formatINR(priceTo)}`;
  return (
    <div className="text-sm">
      {prices && <p className="font-medium text-neutral-900 tabular-nums">{prices}</p>}
      {hasQuoteOnlyVariants && (
        <p className="text-xs font-medium text-accent-700">Request a Quote</p>
      )}
    </div>
  );
}
