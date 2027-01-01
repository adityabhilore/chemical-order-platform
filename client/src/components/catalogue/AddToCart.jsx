import { useId, useState } from 'react';
import { quantityProblem } from '@bhilore/shared/schemas/account';
import { ShoppingCart } from 'lucide-react';
import { useLocation } from 'react-router';
import { useAuth } from '../../auth/auth-context.js';
import { useCart } from '../../cart/cart-context.js';
import { useInView } from '../../hooks/useInView.js';
import { formatPack } from '../../lib/format.js';
import { QuantityInput } from '../account/QuantityInput.jsx';
import { useToast } from '../feedback/toast-context.js';
import { Button, ButtonLink } from '../ui/Button.jsx';
import { OrderBar } from './OrderBar.jsx';

/**
 * Number of packs + "Add to cart" for one pack size. After adding, the slide-out cart
 * opens with the new total. Visitors are asked to log in (and come back here); admins are
 * told ordering is for customer accounts. A pack that is out of stock cannot be ordered.
 * `prominent`: larger, for the price box at the top of the product page.
 * `barSlot`: element for the phone order bar, shown while this button is off the screen.
 */
export function AddToCart({ productName, variant, prominent = false, barSlot = null }) {
  const { status, isCustomer } = useAuth();
  const { cart, add, openPanel } = useCart();
  const toast = useToast();
  const location = useLocation();
  const errorId = useId();
  const [quantity, setQuantity] = useState(variant.minOrderQty);
  const [error, setError] = useState(null);
  const [adding, setAdding] = useState(false);
  const [areaRef, inView] = useInView('-64px 0px 0px'); // 64 px: the sticky header
  const pack = formatPack(variant.packSize, variant.packUnit, variant.packagingType);
  const bar = { slot: inView ? null : barSlot, pack, price: variant.price };

  if (variant.availability === 'OUT_OF_STOCK') {
    return prominent ? (
      <p className="rounded-xl bg-neutral-50 px-4 py-3 text-sm text-neutral-700">
        This pack is out of stock and cannot be ordered now. Use &ldquo;Ask about this
        product&rdquo; and we will tell you when it is available.
      </p>
    ) : (
      <p className="text-xs text-neutral-600">Cannot be ordered now</p>
    );
  }
  if (status === 'loading') {
    return <div ref={areaRef} className={prominent ? 'h-10' : 'h-8'} aria-hidden="true" />;
  }
  if (status === 'anonymous') {
    const next = encodeURIComponent(location.pathname);
    return (
      <div ref={areaRef}>
        <ButtonLink
          to={`/login?next=${next}`}
          size={prominent ? 'md' : 'sm'}
          variant={prominent ? 'primary' : 'secondary'}
          fullWidth={prominent}
        >
          Log in to order
        </ButtonLink>
        <OrderBar {...bar}>
          <ButtonLink to={`/login?next=${next}`}>Log in to order</ButtonLink>
        </OrderBar>
      </div>
    );
  }
  if (!isCustomer) {
    return <p className="text-xs text-neutral-600">Ordering is for customer accounts</p>;
  }

  const inCart = cart?.items.find((line) => line.variantId === variant.id)?.quantity ?? 0;

  async function handleAdd() {
    const problem = quantityProblem(Number(quantity), variant);
    if (problem) {
      setError(problem);
      return;
    }
    setError(null);
    setAdding(true);
    try {
      await add(variant.id, Number(quantity));
      toast.success(`Added ${quantity} × ${pack} of ${productName} to your cart.`);
      setQuantity(variant.minOrderQty);
      openPanel(); // show the cart with its new total straight away
    } catch (apiError) {
      const message = apiError.details?.[0]?.message ?? apiError.message;
      setError(message);
      toast.error(message);
    } finally {
      setAdding(false);
    }
  }

  return (
    <div ref={areaRef} className="flex flex-col gap-1">
      <div className="flex flex-wrap items-center gap-2">
        <QuantityInput
          label={`Number of packs of ${pack}`}
          value={quantity}
          onChange={(value) => {
            setQuantity(value);
            setError(null);
          }}
          min={variant.minOrderQty}
          step={variant.orderQtyStep}
          size={prominent ? 'md' : 'sm'}
          invalid={Boolean(error)}
          describedBy={error ? errorId : undefined}
        />
        <Button
          size={prominent ? 'md' : 'sm'}
          leftIcon={ShoppingCart}
          loading={adding}
          onClick={handleAdd}
          className={prominent ? 'flex-1' : undefined}
        >
          {prominent ? (
            <>
              Add to cart<span className="sr-only">: {pack}</span>
            </>
          ) : (
            <>
              Add<span className="sr-only"> {pack} to cart</span>
            </>
          )}
        </Button>
      </div>
      {error && (
        <p id={errorId} className="text-xs text-danger-700">
          {error}
        </p>
      )}
      {!error && inCart > 0 && <p className="text-xs text-success-800">{inCart} in your cart</p>}
      <OrderBar {...bar} error={error}>
        <Button loading={adding} onClick={handleAdd}>
          Add {quantity} to cart<span className="sr-only">: {pack}</span>
        </Button>
      </OrderBar>
    </div>
  );
}
