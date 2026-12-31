import { ShoppingBag } from 'lucide-react';
import { Link } from 'react-router';
import { useAuth } from '../../auth/auth-context.js';
import { useCart } from '../../cart/cart-context.js';
import { useToast } from '../feedback/toast-context.js';
import { cn } from '../../lib/cn.js';

const baseClass =
  'relative inline-flex size-10 items-center justify-center rounded-xl text-neutral-700 transition-colors hover:bg-neutral-100 hover:text-neutral-950';

/**
 * Header bag button with the number of items.
 * - Customer: opens the slide-out cart (CartDrawer).
 * - Visitor: goes to log in, then to the cart (the cart is saved in the account, D-049).
 * - Admin: shown too (so the website looks the same as for customers); explains that
 *   ordering needs a customer account (admins do not order).
 * - While the login is being checked: a still icon, so the header does not jump.
 */
export function CartLink({ className }) {
  const { status, isCustomer } = useAuth();
  const { count, panelOpen, openPanel } = useCart();
  const toast = useToast();

  if (status === 'loading') {
    return (
      <span aria-hidden="true" className={cn(baseClass, 'text-neutral-400', className)}>
        <ShoppingBag className="size-5" />
      </span>
    );
  }

  if (status === 'anonymous') {
    return (
      <Link
        to={`/login?next=${encodeURIComponent('/cart')}`}
        aria-label="Your cart"
        title="Log in to see your cart"
        className={cn(baseClass, className)}
      >
        <ShoppingBag className="size-5" aria-hidden="true" />
      </Link>
    );
  }
  if (!isCustomer) {
    return (
      <button
        type="button"
        aria-label="Your cart"
        onClick={() =>
          toast.info('You are logged in as admin. To try the cart, log in with a customer account.')
        }
        className={cn(baseClass, className)}
      >
        <ShoppingBag className="size-5" aria-hidden="true" />
      </button>
    );
  }

  const label = count === 1 ? 'Cart, 1 item' : `Cart, ${count} items`;
  return (
    <button
      type="button"
      aria-label={label}
      aria-haspopup="dialog"
      aria-expanded={panelOpen}
      onClick={openPanel}
      className={cn(baseClass, panelOpen && 'bg-primary-50 text-primary-700', className)}
    >
      <ShoppingBag className="size-5" aria-hidden="true" />
      {count > 0 && (
        <span
          aria-hidden="true"
          className="absolute -top-0.5 -right-0.5 grid h-5 min-w-5 place-items-center rounded-full bg-primary-600 px-1 text-xs font-semibold text-white tabular-nums"
        >
          {count > 99 ? '99+' : count}
        </span>
      )}
    </button>
  );
}
