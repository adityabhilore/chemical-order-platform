// "Order again" on an order request: puts the same packs back in the cart at today's prices
// (decision D-076). Nothing is sent until the customer checks the cart and sends it.
import { useState } from 'react';
import { RotateCcw } from 'lucide-react';
import { useCart } from '../../cart/cart-context.js';
import { useToast } from '../feedback/toast-context.js';
import { Button } from '../ui';

/** `onResult(result)`: { added, adjusted, skipped: [{ name, reason }] }, to show what was left out. */
export function ReorderButton({ orderNumber, onResult }) {
  const { reorder, openPanel } = useCart();
  const toast = useToast();
  const [busy, setBusy] = useState(false);

  async function handleClick() {
    setBusy(true);
    try {
      const result = await reorder(orderNumber);
      onResult(result);
      if (result.added > 0 && result.skipped.length === 0 && result.adjusted === 0) {
        toast.success('The items are in your cart, at today’s prices.');
        openPanel();
      }
    } catch (error) {
      toast.error(error.message);
    } finally {
      setBusy(false);
    }
  }

  return (
    <Button variant="secondary" leftIcon={RotateCcw} loading={busy} onClick={handleClick}>
      Order again
    </Button>
  );
}
