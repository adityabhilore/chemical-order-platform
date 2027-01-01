// The customer's cart (decision D-049). Prices and totals shown here come from the server.
import { useEffect, useId, useRef, useState } from 'react';
import { quantityProblem } from '@bhilore/shared/schemas/account';
import { ArrowRight, ShoppingCart, Trash2 } from 'lucide-react';
import { Link } from 'react-router';
import { VerifyEmailNotice } from '../../components/account/VerifyEmailNotice.jsx';
import { QuantityInput } from '../../components/account/QuantityInput.jsx';
import { Price } from '../../components/catalogue/Price.jsx';
import { ProductImage } from '../../components/catalogue/ProductImage.jsx';
import { useConfirm } from '../../components/feedback/confirm-context.js';
import { useToast } from '../../components/feedback/toast-context.js';
import { Container } from '../../components/layout/Container.jsx';
import {
  Breadcrumbs,
  Button,
  ButtonLink,
  EmptyState,
  ErrorState,
  LoadingRegion,
  Skeleton,
} from '../../components/ui';
import { useCart } from '../../cart/cart-context.js';
import { formatINR, formatPack } from '../../lib/format.js';
import { OrderSummary } from './OrderSummary.jsx';
import { PageTitle } from '../../site/PageTitle.jsx';

export default function CartPage() {
  const { cart, loading, error, reload } = useCart();

  return (
    <Container className="py-8 sm:py-10">
      <PageTitle title={'Your cart'} />
      <Breadcrumbs items={[{ label: 'Home', to: '/home' }, { label: 'Cart' }]} />
      <h1 className="mt-3 text-3xl font-semibold tracking-tight text-neutral-950">Your cart</h1>
      <VerifyEmailNotice className="mt-6" />

      {error && !cart ? (
        <div className="mt-8 rounded-2xl border border-neutral-200">
          <ErrorState titleAs="h2" message={error.message} onRetry={reload} />
        </div>
      ) : loading || !cart ? (
        <LoadingRegion label="Loading your cart…" className="mt-8 grid gap-6 lg:grid-cols-3">
          <div className="flex flex-col gap-4 lg:col-span-2">
            <Skeleton className="h-32 rounded-2xl" />
            <Skeleton className="h-32 rounded-2xl" />
          </div>
          <Skeleton className="h-56 rounded-2xl" />
        </LoadingRegion>
      ) : cart.items.length === 0 ? (
        <div className="mt-8 rounded-2xl border border-neutral-200">
          <EmptyState
            icon={ShoppingCart}
            titleAs="h2"
            title="Your cart is empty"
            description="Browse the catalogue, choose grades and pack sizes, and add them here."
            action={<ButtonLink to="/products">Browse products</ButtonLink>}
          />
        </div>
      ) : (
        <div className="mt-8 grid grid-cols-1 items-start gap-6 lg:grid-cols-3">
          <section aria-labelledby="cart-items" className="lg:col-span-2">
            <h2 id="cart-items" className="sr-only">
              Items
            </h2>
            <ul className="flex flex-col gap-4">
              {cart.items.map((line) => (
                <li key={line.variantId}>
                  <CartLine line={line} />
                </li>
              ))}
            </ul>
          </section>
          <OrderSummary summary={cart.summary} className="lg:sticky lg:top-24">
            {cart.summary.problems > 0 && (
              <p className="text-sm text-danger-700">
                Please fix the marked items before you continue.
              </p>
            )}
            {cart.summary.canCheckout ? (
              <ButtonLink to="/checkout" size="lg" fullWidth rightIcon={ArrowRight}>
                Continue to checkout
              </ButtonLink>
            ) : (
              <Button size="lg" fullWidth disabled rightIcon={ArrowRight}>
                Continue to checkout
              </Button>
            )}
            <ButtonLink to="/products" variant="ghost" fullWidth>
              Add more products
            </ButtonLink>
          </OrderSummary>
        </div>
      )}
    </Container>
  );
}

const SAVE_DELAY_MS = 500;

function CartLine({ line }) {
  const { setQuantity, remove } = useCart();
  const confirm = useConfirm();
  const toast = useToast();
  const errorId = useId();
  const [value, setValue] = useState(line.quantity);
  const [error, setError] = useState(null);
  const [saving, setSaving] = useState(false);
  const timer = useRef(null);
  const { product, variant } = line;
  const pack = formatPack(variant.packSize, variant.packUnit, variant.packagingType);
  const unavailable = ['UNAVAILABLE', 'OUT_OF_STOCK'].includes(line.problem?.code);

  useEffect(() => () => clearTimeout(timer.current), []);

  async function save(quantity) {
    const problem = quantityProblem(quantity, variant);
    if (problem) {
      setError(problem);
      return;
    }
    setSaving(true);
    try {
      await setQuantity(line.variantId, quantity);
    } catch (apiError) {
      setError(apiError.details?.[0]?.message ?? apiError.message);
    } finally {
      setSaving(false);
    }
  }

  function change(quantity) {
    setValue(quantity);
    setError(null);
    clearTimeout(timer.current);
    if (quantity !== '') timer.current = setTimeout(() => save(quantity), SAVE_DELAY_MS);
  }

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

  const message = error ?? line.problem?.message;

  return (
    <article className="flex gap-4 rounded-2xl border border-neutral-200 bg-white p-4 sm:p-5">
      <ProductImage
        image={product.image ? { ...product.image, altText: '' } : null}
        width={96}
        ratio="aspect-square"
        className="w-20 shrink-0 rounded-xl border border-neutral-100 sm:w-24"
      />
      <div className="flex min-w-0 flex-1 flex-col gap-3 sm:flex-row sm:justify-between">
        <div className="min-w-0">
          <h3 className="font-semibold text-neutral-900">
            <Link
              to={`/products/${product.slug}`}
              className="hover:text-primary-700 hover:underline"
            >
              {product.name}
            </Link>
          </h3>
          <p className="mt-0.5 text-sm text-neutral-700">
            {pack}
            {variant.grade ? ` · ${variant.grade}` : ''}
          </p>
          <p className="font-mono text-xs text-neutral-500">{variant.sku}</p>
          <div className="mt-2 text-sm">
            {unavailable ? null : <Price priceStatus={variant.priceStatus} price={variant.price} />}
          </div>
        </div>

        <div className="flex flex-col gap-2 sm:items-end">
          <div className="flex flex-wrap items-center gap-2">
            {!unavailable && (
              <QuantityInput
                label={`Number of packs of ${product.name}, ${pack}`}
                value={value}
                onChange={change}
                min={variant.minOrderQty}
                step={variant.orderQtyStep}
                invalid={Boolean(message)}
                describedBy={message ? errorId : undefined}
              />
            )}
            <Button
              variant="danger-ghost"
              size="sm"
              leftIcon={Trash2}
              onClick={handleRemove}
              aria-label={`Remove ${product.name}, ${pack}`}
            >
              Remove
            </Button>
          </div>
          {!unavailable && (
            <p className="text-sm text-neutral-700" aria-live="polite">
              {saving ? (
                'Saving…'
              ) : line.lineTotal ? (
                <>
                  Line total{' '}
                  <span className="font-semibold text-neutral-900 tabular-nums">
                    {formatINR(line.lineTotal)}
                  </span>
                </>
              ) : (
                'Price on quote'
              )}
            </p>
          )}
          {message && (
            <p id={errorId} className="text-sm text-danger-700 sm:text-right">
              {message}
            </p>
          )}
        </div>
      </div>
    </article>
  );
}
