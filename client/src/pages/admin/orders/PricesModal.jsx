// "Edit prices" dialog (D-058): one price per pack for each line. Empty = "Request a Quote".
// The totals shown here are only a preview; the server recalculates and saves the real ones.
import { useEffect, useId } from 'react';
import { zodResolver } from '@hookform/resolvers/zod';
import { orderPricesSchema } from '@bhilore/shared/schemas/adminOrders';
import { IndianRupee } from 'lucide-react';
import { useForm, useWatch } from 'react-hook-form';
import { useToast } from '../../../components/feedback/toast-context.js';
import { Button, Modal, TextField } from '../../../components/ui';
import { api } from '../../../lib/apiClient.js';
import { formatINR, formatPack } from '../../../lib/format.js';
import { applyServerFieldErrors } from '../../../lib/formErrors.js';

const toValues = (order) => ({
  items: order.items.map((item) => ({ id: item.id, unitPrice: item.unitPrice ?? '' })),
});

/** Preview only: price × packs, or null when empty / not a valid amount. */
function previewTotal(price, quantity) {
  if (!/^\d{1,10}(?:\.\d{1,2})?$/.test(String(price ?? '').trim())) return null;
  return Number(price) * quantity;
}

export function PricesModal({ open, onClose, order, onSaved }) {
  const toast = useToast();
  const formId = useId();
  const {
    register,
    control,
    reset,
    handleSubmit,
    setError,
    formState: { errors, isSubmitting },
  } = useForm({ resolver: zodResolver(orderPricesSchema), defaultValues: toValues(order) });
  const prices = useWatch({ control, name: 'items' }) ?? [];

  // Fresh values from the order each time the dialog opens
  useEffect(() => {
    if (open) reset(toValues(order));
  }, [open, order, reset]);

  let subtotal = 0;
  let unpriced = 0;
  order.items.forEach((item, index) => {
    const total = previewTotal(prices[index]?.unitPrice, item.quantity);
    if (total === null) unpriced += 1;
    else subtotal += total;
  });

  async function save(values) {
    try {
      const data = await api.patch(`/admin/orders/${order.orderNumber}/prices`, values);
      toast.success(
        data.changed
          ? `Prices saved: ${data.changed} line${data.changed === 1 ? '' : 's'} changed.`
          : 'No prices were changed.',
      );
      onSaved(data.order);
    } catch (error) {
      const fields = order.items.map((_, index) => `items.${index}.unitPrice`);
      const shown = applyServerFieldErrors(error, setError, fields);
      toast.error(shown ? 'Please check the highlighted prices.' : error.message);
    }
  }

  return (
    <Modal
      open={open}
      onClose={onClose}
      dismissible={!isSubmitting}
      size="lg"
      title="Edit prices"
      description="Price per pack, excluding taxes. Leave a price empty to keep the line as “Request a Quote”. The customer sees the saved prices on their order page."
      footer={
        <>
          <Button variant="secondary" onClick={onClose} disabled={isSubmitting}>
            Cancel
          </Button>
          <Button type="submit" form={formId} loading={isSubmitting}>
            Save prices
          </Button>
        </>
      }
    >
      <form id={formId} noValidate onSubmit={handleSubmit(save)} className="flex flex-col gap-4">
        <ul className="flex flex-col gap-3">
          {order.items.map((item, index) => {
            const total = previewTotal(prices[index]?.unitPrice, item.quantity);
            return (
              <li
                key={item.id}
                className="grid gap-3 rounded-xl border border-neutral-200 p-4 sm:grid-cols-[minmax(0,1fr)_11rem]"
              >
                <div className="min-w-0 text-sm">
                  <p className="font-medium text-neutral-900">{item.productName}</p>
                  <p className="text-neutral-700">
                    {formatPack(item.packSize, item.packUnit, item.packagingType)}
                    {item.gradeName ? ` · ${item.gradeName}` : ''}
                  </p>
                  <p className="mt-1 text-neutral-600">
                    {item.quantity} pack{item.quantity === 1 ? '' : 's'} · line total{' '}
                    <span className="font-medium text-neutral-900 tabular-nums">
                      {total === null ? 'Request a Quote' : formatINR(total)}
                    </span>
                  </p>
                </div>
                <input type="hidden" {...register(`items.${index}.id`)} />
                <TextField
                  label={
                    <>
                      Price per pack (₹)
                      <span className="sr-only">
                        {` for ${item.productName}, ${formatPack(item.packSize, item.packUnit, item.packagingType)}`}
                      </span>
                    </>
                  }
                  leftIcon={IndianRupee}
                  inputMode="decimal"
                  autoComplete="off"
                  placeholder="Request a Quote"
                  error={errors.items?.[index]?.unitPrice?.message}
                  {...register(`items.${index}.unitPrice`)}
                />
              </li>
            );
          })}
        </ul>
        <div className="flex flex-wrap items-center justify-between gap-2 rounded-xl bg-neutral-50 px-4 py-3 text-sm">
          <span className="text-neutral-700">
            Preview: subtotal of priced lines
            {unpriced > 0 && ` (${unpriced} still on quote)`}
          </span>
          <span className="text-base font-semibold text-neutral-950 tabular-nums">
            {formatINR(subtotal)}
          </span>
        </div>
      </form>
    </Modal>
  );
}
