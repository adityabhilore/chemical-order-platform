// Price box at the top of a product page: choose a pack, see its price, minimum order and
// availability, and add it to the cart. The full list of packs stays below on the page.
import { useState } from 'react';
import { formatINR, formatNumber, formatPack } from '../../lib/format.js';
import { AvailabilityBadge } from '../status/StatusBadges.jsx';
import { SelectField } from '../ui/SelectField.jsx';
import { AddToCart } from './AddToCart.jsx';
import { Price } from './Price.jsx';

/** Up to this many packs are shown as buttons; more would push the price down the page. */
const MAX_BUTTONS = 6;

const packLabel = (variant) =>
  formatPack(variant.packSize, variant.packUnit, variant.packagingType);
const inStock = (variant) => variant.availability !== 'OUT_OF_STOCK';

function packDetail(variant) {
  const price = variant.price === null ? 'Quote' : formatINR(variant.price);
  return [variant.grade?.name, inStock(variant) ? price : 'Out of stock']
    .filter(Boolean)
    .join(' · ');
}

function minimumOrder({ minOrderQty, orderQtyStep }) {
  const packs = `${formatNumber(minOrderQty)} pack${minOrderQty === 1 ? '' : 's'}`;
  return orderQtyStep > 1 ? `${packs}, in steps of ${formatNumber(orderQtyStep)}` : packs;
}

/** `barSlot`: where the phone order bar is drawn (see OrderBar). */
export function BuyBox({ product, barSlot, children }) {
  const { variants } = product;
  // Start with a pack that can be ordered
  const [selectedId, setSelectedId] = useState((variants.find(inStock) ?? variants[0]).id);
  const selected = variants.find((variant) => variant.id === selectedId) ?? variants[0];

  return (
    <section
      aria-label="Price and order"
      className="mt-6 rounded-2xl border border-neutral-200 p-5 shadow-sm"
    >
      <PackChoice variants={variants} selected={selected} onSelect={setSelectedId} />

      <div className="mt-5 flex flex-wrap items-center justify-between gap-x-4 gap-y-2">
        <Price priceStatus={selected.priceStatus} price={selected.price} size="lg" />
        <AvailabilityBadge availability={selected.availability} wrap />
      </div>
      <p className="mt-1 text-sm text-neutral-600">
        Minimum order: {minimumOrder(selected)}
        {selected.price !== null && ' · excluding taxes'}
      </p>

      <div className="mt-4">
        {/* key: another pack starts again with its own minimum quantity */}
        <AddToCart
          key={selected.id}
          productName={product.name}
          variant={selected}
          prominent
          barSlot={barSlot}
        />
      </div>
      {variants.length > 1 && (
        <a
          href="#packs"
          className="mt-3 inline-block text-sm font-semibold text-primary-700 hover:underline"
        >
          Compare all {variants.length} pack sizes
        </a>
      )}
      {children}
    </section>
  );
}

function PackChoice({ variants, selected, onSelect }) {
  if (variants.length === 1) {
    return (
      <p className="font-medium text-neutral-900">
        {packLabel(selected)}
        {selected.grade && (
          <span className="font-normal text-neutral-600"> · {selected.grade.name}</span>
        )}
      </p>
    );
  }

  if (variants.length > MAX_BUTTONS) {
    return (
      <SelectField
        label="Pack size"
        value={selected.id}
        onChange={(event) => onSelect(event.target.value)}
        options={variants.map((variant) => ({
          value: variant.id,
          label: `${packLabel(variant)} · ${packDetail(variant)}`,
        }))}
      />
    );
  }

  return (
    <fieldset>
      <legend className="text-sm font-medium text-neutral-800">Pack size</legend>
      <div className="mt-2 flex flex-wrap gap-2">
        {variants.map((variant) => (
          <label
            key={variant.id}
            className="relative cursor-pointer rounded-xl border border-neutral-450 px-3 py-2 text-sm transition-colors hover:border-primary-600 has-checked:border-primary-600 has-checked:bg-primary-50 has-checked:ring-1 has-checked:ring-primary-600 has-focus-visible:outline-2 has-focus-visible:outline-offset-2 has-focus-visible:outline-primary-500"
          >
            <input
              type="radio"
              name="pack"
              value={variant.id}
              checked={variant.id === selected.id}
              onChange={() => onSelect(variant.id)}
              className="sr-only"
            />
            <span className="block font-medium text-neutral-900">{packLabel(variant)}</span>
            <span className="block text-xs text-neutral-600">{packDetail(variant)}</span>
          </label>
        ))}
      </div>
    </fieldset>
  );
}
