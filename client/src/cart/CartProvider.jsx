// Loads the cart once for a logged-in CUSTOMER and shares it with the header badge,
// product pages, the cart page and checkout.
import { useCallback, useMemo, useState } from 'react';
import { useAuth } from '../auth/auth-context.js';
import { useApiQuery } from '../hooks/useApiQuery.js';
import { api } from '../lib/apiClient.js';
import { CartContext } from './cart-context.js';

export function CartProvider({ children }) {
  const { user, isCustomer } = useAuth();
  // The user id makes the address different per account, so a new login never shows
  // the previous person's cart for a moment (the server ignores this parameter).
  const query = useApiQuery(isCustomer ? `/cart?for=${user.id}` : null);
  const { setData, reload } = query;
  // The slide-out cart panel (CartDrawer) opened from the header or after "Add".
  const [panelOpen, setPanelOpen] = useState(false);
  const openPanel = useCallback(() => setPanelOpen(true), []);
  const closePanel = useCallback(() => setPanelOpen(false), []);

  const apply = useCallback(
    (data) => {
      setData(data);
      return data.cart;
    },
    [setData],
  );

  const add = useCallback(
    (variantId, quantity) => api.post('/cart/items', { variantId, quantity }).then(apply),
    [apply],
  );
  const setQuantity = useCallback(
    (variantId, quantity) => api.patch(`/cart/items/${variantId}`, { quantity }).then(apply),
    [apply],
  );
  const remove = useCallback(
    (variantId) => api.delete(`/cart/items/${variantId}`).then(apply),
    [apply],
  );
  // "Order again": also tells what could not be added
  const reorder = useCallback(
    (orderNumber) =>
      api.post(`/orders/${orderNumber}/reorder`).then(({ cart: updated, ...result }) => {
        apply({ cart: updated });
        return result;
      }),
    [apply],
  );

  const cart = isCustomer ? (query.data?.cart ?? null) : null;
  const value = useMemo(
    () => ({
      cart,
      count: cart?.summary.lineCount ?? 0,
      loading: isCustomer && !query.data && !query.error,
      error: isCustomer ? query.error : null,
      add,
      setQuantity,
      remove,
      reorder,
      reload,
      panelOpen: isCustomer && panelOpen,
      openPanel,
      closePanel,
    }),
    [
      cart,
      isCustomer,
      query.data,
      query.error,
      add,
      setQuantity,
      remove,
      reorder,
      reload,
      panelOpen,
      openPanel,
      closePanel,
    ],
  );

  return <CartContext.Provider value={value}>{children}</CartContext.Provider>;
}
