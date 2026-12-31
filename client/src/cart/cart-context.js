import { createContext, useContext } from 'react';

export const CartContext = createContext(null);

/**
 * The logged-in customer's cart (saved in their account, decision D-049).
 * const { cart, count, loading, error, add, setQuantity, remove, reload } = useCart();
 * const { panelOpen, openPanel, closePanel } = useCart(); // the slide-out cart panel
 * cart = null for visitors and admins. Every action returns the new cart, freshly
 * calculated by the server (prices and totals are never calculated in the browser).
 */
export function useCart() {
  const context = useContext(CartContext);
  if (!context) throw new Error('useCart must be used inside <CartProvider>');
  return context;
}
