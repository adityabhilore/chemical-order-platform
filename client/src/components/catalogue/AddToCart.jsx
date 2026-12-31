import { useId, useState } from 'react';
import { quantityProblem } from '@bhilore/shared/schemas/account';
import { ShoppingCart } from 'lucide-react';
import { useLocation } from 'react-router';
import { useAuth } from '../../auth/auth-context.js';
import { useCart } from '../../cart/cart-context.js';
import { formatPack } from '../../lib/format.js';
import { QuantityInput } from '../account/QuantityInput.jsx';
import { useToast } from '../feedback/toast-context.js';
import { Button, ButtonLink } from '../ui/Button.jsx';

/**
 * Number of packs + "Add to cart" for one pack size. After adding, the slide-out cart
 * opens with the new total. Visitors are asked to log in (and come back here); admins are
 * told ordering is for customer accounts.
 * `prominent`: larger, for the price box at the top of the product page.
 */
export function AddToCart({ productName, variant, prominent = false }) {
  const { status, isCustomer } = useAuth();
  const { cart, add, openPanel } = useCart();
  const toast = useToast();
  const location = useLocation();
  const errorId = useId();
  const [quantity, setQuantity] = useState(variant.minOrderQty);
  const [error, setError] = useState(null);
  const [adding, setAdding] = useState(false);

  if (status === 'loading') {
    return <div className={prominent ? 'h-10' : 'h-8'} aria-hidden="true" />;
  }
  if (status === 'anonymous') {
    const next = encodeURIComponent(location.pathname);
    return (
      <ButtonLink
        to={`/login?next=${next}`}
        size={prominent ? 'md' : 'sm'}
        variant={prominent ? 'primary' : 'secondary'}
        fullWidth={prominent}
      >
        Log in to order
      </ButtonLink>
    );
  }
  if (!isCustomer) {
    return <p className="text-xs text-neutral-600">Ordering is for customer accounts</p>;
  }

  const pack = formatPack(variant.packSize, variant.packUnit, variant.packagingType);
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
    <div className="flex flex-col gap-1">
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
    </div>
  );
}
