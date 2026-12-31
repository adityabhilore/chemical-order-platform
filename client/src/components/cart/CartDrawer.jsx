// Slide-out cart ("bag") on the right: opened from the header bag button or right after
// "Add" on a product. Shows every line with its total and the cart subtotal, then sends the
// customer to the cart page or checkout. Prices and totals come from the server (rule 6).
import { useEffect, useRef } from 'react';
import { ArrowRight, ShoppingBag, Trash2, X } from 'lucide-react';
import { Link, useLocation } from 'react-router';
import { useCart } from '../../cart/cart-context.js';
import { formatINR, formatNumber, formatPack } from '../../lib/format.js';
import { ProductImage } from '../catalogue/ProductImage.jsx';
import { useConfirm } from '../feedback/confirm-context.js';
import { useToast } from '../feedback/toast-context.js';
import { Drawer } from '../layout/Drawer.jsx';
import {
  Button,
  ButtonLink,
  EmptyState,
  ErrorState,
  IconButton,
  LoadingRegion,
  Skeleton,
} from '../ui';

export function CartDrawer() {
  const { cart, loading, error, reload, panelOpen, closePanel } = useCart();
  const { pathname } = useLocation();
  const lastPath = useRef(pathname);

  // Close when the page changes (a link inside was followed, or the browser went back).
  useEffect(() => {
    if (lastPath.current !== pathname) closePanel();
    lastPath.current = pathname;
  }, [pathname, closePanel]);

  const count = cart?.summary.lineCount ?? 0;

  return (
    <Drawer
      open={panelOpen}
      onClose={closePanel}
      side="right"
      label="Your cart"
      className="w-[min(26rem,92vw)] bg-white"
    >
      <div className="flex h-full flex-col">
        <div className="flex h-16 shrink-0 items-center justify-between gap-3 border-b border-neutral-200 px-5">
          <h2 className="flex items-center gap-2 font-display text-xl font-semibold text-neutral-950">
            <ShoppingBag className="size-5 text-primary-700" aria-hidden="true" />
            Your cart
            {count > 0 && (
              <span className="text-sm font-normal text-neutral-600">
                ({count === 1 ? '1 item' : `${formatNumber(count)} items`})
              </span>
            )}
          </h2>
          <IconButton icon={X} label="Close cart" onClick={closePanel} />
        </div>

        {error && !cart ? (
          <div className="flex-1 overflow-y-auto">
            <ErrorState titleAs="h3" message={error.message} onRetry={reload} />
          </div>
        ) : loading || !cart ? (
          <LoadingRegion label="Loading your cart…" className="flex flex-col gap-4 p-5">
            <Skeleton className="h-20 rounded-xl" />
            <Skeleton className="h-20 rounded-xl" />
          </LoadingRegion>
        ) : cart.items.length === 0 ? (
          <div className="flex-1 overflow-y-auto">
            <EmptyState
              icon={ShoppingBag}
              titleAs="h3"
              title="Your cart is empty"
              description="Choose a grade and pack size on any product and add it here."
              action={<ButtonLink to="/products">Browse products</ButtonLink>}
            />
          </div>
        ) : (
          <>
            <ul className="flex-1 divide-y divide-neutral-100 overflow-y-auto px-5">
              {cart.items.map((line) => (
                <li key={line.variantId} className="py-4">
                  <PanelLine line={line} />
                </li>
              ))}
            </ul>
            <PanelSummary summary={cart.summary} />
          </>
        )}
      </div>
    </Drawer>
  );
}

function PanelLine({ line }) {
  const { remove } = useCart();
  const confirm = useConfirm();
  const toast = useToast();
  const { product, variant } = line;
  const pack = formatPack(variant.packSize, variant.packUnit, variant.packagingType);
  const priced = variant.priceStatus === 'CONFIRMED' && variant.price != null;

  async function handleRemove() {
    const removed = await confirm({
      title: 'Remove from cart?',
      description: `${product.name}, ${pack} will be removed from your cart.`,
      confirmLabel: 'Remove',
      tone: 'danger',
      onConfirm: () => remove(line.variantId),
    });
    if (removed) toast.success('Removed from your cart');
  }

  return (
    <article className="flex gap-3">
      <ProductImage
        image={product.image ? { ...product.image, altText: '' } : null}
        width={72}
        ratio="aspect-square"
        className="w-16 shrink-0 rounded-lg border border-neutral-100"
      />
      <div className="min-w-0 flex-1">
        <div className="flex items-start justify-between gap-2">
          <h3 className="text-sm leading-snug font-semibold text-neutral-900">
            <Link
              to={`/products/${product.slug}`}
              className="hover:text-primary-700 hover:underline"
            >
              {product.name}
            </Link>
          </h3>
          <button
            type="button"
            onClick={handleRemove}
            aria-label={`Remove ${product.name}, ${pack}`}
            className="-mt-1 -mr-1 grid size-8 shrink-0 place-items-center rounded-lg text-neutral-500 transition-colors hover:bg-danger-50 hover:text-danger-700"
          >
            <Trash2 className="size-4" aria-hidden="true" />
          </button>
        </div>
        <p className="text-xs text-neutral-600">
          {pack}
          {variant.grade ? ` · ${variant.grade}` : ''}
        </p>
        <div className="mt-1.5 flex items-baseline justify-between gap-2 text-sm">
          <span className="text-neutral-700 tabular-nums">
            {formatNumber(line.quantity)} {line.quantity === 1 ? 'pack' : 'packs'}
            {priced && <> × {formatINR(variant.price)}</>}
          </span>
          {line.problem ? null : line.lineTotal ? (
            <span className="font-semibold text-neutral-950 tabular-nums">
              {formatINR(line.lineTotal)}
            </span>
          ) : (
            <span className="text-xs font-semibold text-accent-700">Request a Quote</span>
          )}
        </div>
        {line.problem && <p className="mt-1 text-xs text-danger-700">{line.problem.message}</p>}
      </div>
    </article>
  );
}

function PanelSummary({ summary }) {
  const { closePanel } = useCart();
  return (
    <div className="shrink-0 border-t border-neutral-200 bg-neutral-50 px-5 pt-4 pb-5">
      <dl className="flex flex-col gap-1.5 text-sm">
        <div className="flex justify-between gap-4">
          <dt className="text-neutral-600">Items</dt>
          <dd className="text-neutral-900 tabular-nums">
            {formatNumber(summary.lineCount)} ({formatNumber(summary.packCount)} packs)
          </dd>
        </div>
        <div className="flex items-baseline justify-between gap-4">
          <dt className="font-medium text-neutral-900">Subtotal of priced items</dt>
          <dd className="text-xl font-semibold text-neutral-950 tabular-nums">
            {formatINR(summary.subtotal)}
          </dd>
        </div>
      </dl>
      {summary.hasUnpricedItems && (
        <p className="mt-2 text-xs text-accent-700">
          Some items are &ldquo;Request a Quote&rdquo;: our team will send their price.
        </p>
      )}
      <p className="mt-1.5 text-xs text-neutral-600">
        Prices exclude taxes and delivery. No payment now: this is an order request.
      </p>
      {summary.problems > 0 && (
        <p className="mt-2 text-xs text-danger-700">Fix the marked items in your cart first.</p>
      )}
      <div className="mt-4 flex flex-col gap-2">
        {summary.canCheckout ? (
          <ButtonLink to="/checkout" fullWidth rightIcon={ArrowRight}>
            Checkout
          </ButtonLink>
        ) : (
          <Button fullWidth disabled rightIcon={ArrowRight}>
            Checkout
          </Button>
        )}
        <div className="grid grid-cols-2 gap-2">
          <ButtonLink to="/cart" variant="secondary" fullWidth>
            View cart
          </ButtonLink>
          <Button variant="ghost" fullWidth onClick={closePanel}>
            Keep shopping
          </Button>
        </div>
      </div>
    </div>
  );
}
