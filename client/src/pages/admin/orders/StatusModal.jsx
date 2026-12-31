// "Change status" dialog. Any status can be chosen (D-057). The note is for the team only;
// a cancel reason (only when cancelling) is shown to the customer. No email is sent.
import { useMemo } from 'react';
import { ORDER_STATUSES } from '@bhilore/shared/constants/account';
import { orderStatusChangeSchema } from '@bhilore/shared/schemas/adminOrders';
import { useWatch } from 'react-hook-form';
import { FormModal } from '../../../components/admin/FormModal.jsx';
import { useToast } from '../../../components/feedback/toast-context.js';
import { SelectField, TextAreaField } from '../../../components/ui';
import { api } from '../../../lib/apiClient.js';

const DEFAULTS = { status: '', expectedStatus: '', note: '', cancelReason: '' };

function StatusFields({ form, current }) {
  const {
    register,
    control,
    formState: { errors },
  } = form;
  const chosen = useWatch({ control, name: 'status' });
  return (
    <>
      <SelectField
        label="New status"
        required
        placeholder="Choose…"
        options={ORDER_STATUSES.filter((status) => status.value !== current)}
        error={errors.status?.message ?? errors.expectedStatus?.message}
        className="sm:col-span-2"
        {...register('status')}
      />
      {chosen === 'CANCELLED' && (
        <TextAreaField
          label="Reason shown to the customer"
          optional
          rows={2}
          hint="The customer sees this on their order page."
          error={errors.cancelReason?.message}
          className="sm:col-span-2"
          {...register('cancelReason')}
        />
      )}
      <TextAreaField
        label="Note for the team"
        optional
        rows={3}
        hint="Private. Saved in the status history; the customer never sees it."
        error={errors.note?.message}
        className="sm:col-span-2"
        {...register('note')}
      />
    </>
  );
}

export function StatusModal({ open, onClose, order, onSaved }) {
  const toast = useToast();
  const record = useMemo(() => ({ expectedStatus: order.status }), [order.status]);

  async function save(values) {
    const data = await api.post(`/admin/orders/${order.orderNumber}/status`, values);
    const label = ORDER_STATUSES.find((status) => status.value === values.status)?.label;
    toast.success(`Status changed to ${label}. The customer was not emailed.`);
    onSaved(data.order);
  }

  return (
    <FormModal
      open={open}
      onClose={onClose}
      title="Change status"
      description={`Request ${order.orderNumber}. Every change is saved in the history.`}
      schema={orderStatusChangeSchema}
      defaults={DEFAULTS}
      record={record}
      submitLabel="Change status"
      onSubmit={save}
      size="md"
    >
      {(form) => <StatusFields form={form} current={order.status} />}
    </FormModal>
  );
}
