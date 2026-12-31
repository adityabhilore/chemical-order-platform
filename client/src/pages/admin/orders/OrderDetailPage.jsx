// Admin: one order request with everything the team needs, including PRIVATE fields
// (source, seller, internal notes, who changed what). Customers never see this page.
import { useState } from 'react';
import { zodResolver } from '@hookform/resolvers/zod';
import { orderInternalNotesSchema } from '@bhilore/shared/schemas/adminOrders';
import { ArrowRight, ClipboardList, Lock, Mail, Pencil, Phone, Tag } from 'lucide-react';
import { useForm } from 'react-hook-form';
import { Link, useParams } from 'react-router';
import { useToast } from '../../../components/feedback/toast-context.js';
import {
  NotificationStatusBadge,
  OrderStatusBadge,
} from '../../../components/status/StatusBadges.jsx';
import {
  Alert,
  Badge,
  Button,
  Card,
  CardBody,
  CardHeader,
  EmptyState,
  ErrorState,
  LoadingRegion,
  PageHeader,
  Skeleton,
  TextAreaField,
} from '../../../components/ui';
import { useApiQuery } from '../../../hooks/useApiQuery.js';
import { api } from '../../../lib/apiClient.js';
import { formatDateTime, formatINR, formatPack, formatPhone } from '../../../lib/format.js';
import { applyServerFieldErrors } from '../../../lib/formErrors.js';
import { SourceBadge } from '../products/productUi.jsx';
import { isRetryableType, notificationTypeLabel } from '../notifications/notificationLabels.js';
import { RetryEmailButton } from '../notifications/RetryEmailButton.jsx';
import { PricesModal } from './PricesModal.jsx';
import { StatusModal } from './StatusModal.jsx';
import { PageTitle } from '../../../site/PageTitle.jsx';

const who = (person) =>
  person ? `${person.name}${person.role === 'CUSTOMER' ? ' (customer)' : ''}` : 'System';
const price = (value) => (value == null ? 'Request a Quote' : formatINR(value));

function ItemsCard({ order }) {
  return (
    <Card>
      <CardHeader
        title={`Items (${order.items.length})`}
        description="Source and seller are private: the customer never sees them."
      />
      <div className="overflow-x-auto">
        <table className="w-full min-w-[46rem] text-left text-sm">
          <caption className="sr-only">Items in this request</caption>
          <thead className="border-b border-neutral-200 bg-neutral-50 text-xs font-medium text-neutral-600">
            <tr>
              <th scope="col" className="px-5 py-2.5 sm:px-6">
                Product
              </th>
              <th scope="col" className="px-3 py-2.5">
                <span className="inline-flex items-center gap-1">
                  <Lock className="size-3" aria-hidden="true" /> Source
                </span>
              </th>
              <th scope="col" className="px-3 py-2.5 text-right">
                Packs
              </th>
              <th scope="col" className="px-3 py-2.5 text-right">
                Price per pack
              </th>
              <th scope="col" className="px-5 py-2.5 text-right sm:px-6">
                Line total
              </th>
            </tr>
          </thead>
          <tbody className="divide-y divide-neutral-100">
            {order.items.map((item) => (
              <tr key={item.id} className="align-top">
                <td className="px-5 py-3 sm:px-6">
                  {item.productId ? (
                    <Link
                      to={`/admin/products/${item.productId}`}
                      className="font-medium text-neutral-900 hover:text-primary-700 hover:underline"
                    >
                      {item.productName}
                    </Link>
                  ) : (
                    <span className="font-medium text-neutral-900">{item.productName}</span>
                  )}
                  <p className="text-neutral-700">
                    {formatPack(item.packSize, item.packUnit, item.packagingType)}
                    {item.gradeName ? ` · ${item.gradeName}` : ''}
                    {item.brandName ? ` · ${item.brandName}` : ''}
                  </p>
                  <p className="font-mono text-xs text-neutral-500">
                    {item.variantSku}
                    {item.casNumber ? ` · CAS ${item.casNumber}` : ''}
                  </p>
                </td>
                <td className="px-3 py-3">
                  <SourceBadge sourceType={item.sourceType} />
                  {item.seller && (
                    <p className="mt-1 text-xs text-neutral-600">{item.seller.name}</p>
                  )}
                </td>
                <td className="px-3 py-3 text-right tabular-nums">{item.quantity}</td>
                <td className="px-3 py-3 text-right tabular-nums">
                  {item.unitPrice == null ? (
                    <Badge tone="warning">Request a Quote</Badge>
                  ) : (
                    formatINR(item.unitPrice)
                  )}
                </td>
                <td className="px-5 py-3 text-right font-medium tabular-nums sm:px-6">
                  {item.lineTotal == null ? '–' : formatINR(item.lineTotal)}
                </td>
              </tr>
            ))}
          </tbody>
          <tfoot className="border-t border-neutral-200 bg-neutral-50">
            <tr>
              <th scope="row" colSpan={4} className="px-5 py-3 text-right font-medium sm:px-6">
                Subtotal of priced lines
                {order.hasUnpricedItems && (
                  <span className="block text-xs font-normal text-warning-800">
                    Some lines still need a price
                  </span>
                )}
              </th>
              <td className="px-5 py-3 text-right text-base font-semibold tabular-nums sm:px-6">
                {formatINR(order.subtotal)}
              </td>
            </tr>
          </tfoot>
        </table>
      </div>
    </Card>
  );
}

function HistoryCard({ order }) {
  return (
    <Card>
      <CardHeader title="Status history" description="Every change, who made it and when" />
      <ol className="divide-y divide-neutral-100">
        {[...order.statusHistory].reverse().map((entry) => (
          <li key={entry.id} className="px-5 py-3 text-sm sm:px-6">
            <div className="flex flex-wrap items-center gap-2">
              {entry.fromStatus && (
                <>
                  <OrderStatusBadge status={entry.fromStatus} />
                  <ArrowRight className="size-3.5 text-neutral-500" aria-label="to" />
                </>
              )}
              <OrderStatusBadge status={entry.toStatus} />
            </div>
            <p className="mt-1 text-xs text-neutral-600">
              {formatDateTime(entry.createdAt)} · {who(entry.changedBy)}
            </p>
            {entry.note && (
              <p className="mt-1 whitespace-pre-line text-neutral-800">{entry.note}</p>
            )}
          </li>
        ))}
      </ol>
    </Card>
  );
}

function PriceChangesCard({ order }) {
  if (order.priceChanges.length === 0) return null;
  return (
    <Card>
      <CardHeader title="Price changes" description="Private log of every price entered here" />
      <ul className="divide-y divide-neutral-100">
        {order.priceChanges.map((change) => (
          <li key={change.id} className="px-5 py-3 text-sm sm:px-6">
            <p className="font-medium text-neutral-900">
              {change.productName}{' '}
              <span className="font-mono text-xs font-normal text-neutral-500">
                {change.variantSku}
              </span>
            </p>
            <p className="text-neutral-800 tabular-nums">
              {price(change.oldUnitPrice)} → {price(change.newUnitPrice)}
            </p>
            <p className="text-xs text-neutral-600">
              {formatDateTime(change.createdAt)} · {who(change.changedBy)}
            </p>
          </li>
        ))}
      </ul>
    </Card>
  );
}

function EmailsCard({ order, onChanged }) {
  return (
    <Card>
      <CardHeader
        title="Emails"
        actions={
          <Link
            to={`/admin/notifications?q=${order.orderNumber}`}
            className="text-sm font-medium text-primary-700 hover:underline"
          >
            Notification log
          </Link>
        }
      />
      {order.notifications.length === 0 ? (
        <CardBody>
          <p className="text-sm text-neutral-600">No emails for this request.</p>
        </CardBody>
      ) : (
        <ul className="divide-y divide-neutral-100">
          {order.notifications.map((row) => (
            <li
              key={row.id}
              className="flex flex-wrap items-start justify-between gap-3 px-5 py-3 text-sm sm:px-6"
            >
              <div className="min-w-0">
                <p className="font-medium text-neutral-900">{notificationTypeLabel(row.type)}</p>
                <p className="break-all text-neutral-700">{row.recipient}</p>
                <p className="text-xs text-neutral-600">
                  {formatDateTime(row.sentAt ?? row.createdAt)} · {row.attempts} attempt
                  {row.attempts === 1 ? '' : 's'}
                </p>
                {row.status === 'FAILED' && row.lastError && (
                  <p className="mt-1 text-xs text-danger-700">{row.lastError}</p>
                )}
              </div>
              <div className="flex shrink-0 items-center gap-2">
                <NotificationStatusBadge status={row.status} />
                {row.status === 'FAILED' && isRetryableType(row.type) && (
                  <RetryEmailButton notification={row} onDone={onChanged} />
                )}
              </div>
            </li>
          ))}
        </ul>
      )}
    </Card>
  );
}

function CustomerCard({ order }) {
  const { user } = order;
  return (
    <Card>
      <CardHeader
        title="Customer"
        actions={
          <Link
            to={`/admin/customers/${user.id}`}
            className="text-sm font-medium text-primary-700 hover:underline"
          >
            Account
          </Link>
        }
      />
      <CardBody className="flex flex-col gap-3 text-sm">
        <div>
          <p className="font-semibold text-neutral-900">{order.companyName}</p>
          <p className="text-neutral-700">{order.contactName}</p>
          {!user.isActive && (
            <Badge tone="danger" className="mt-1">
              Account blocked
            </Badge>
          )}
        </div>
        <a
          href={`mailto:${order.email}?subject=${encodeURIComponent(`Your order request ${order.orderNumber}`)}`}
          className="inline-flex items-center gap-2 break-all text-primary-700 hover:underline"
        >
          <Mail className="size-4 shrink-0" aria-hidden="true" />
          {order.email}
        </a>
        <a
          href={`tel:+91${order.phone}`}
          className="inline-flex items-center gap-2 text-primary-700 hover:underline"
        >
          <Phone className="size-4 shrink-0" aria-hidden="true" />
          {formatPhone(order.phone)}
        </a>
        <dl className="grid grid-cols-2 gap-3 border-t border-neutral-100 pt-3">
          <div>
            <dt className="text-xs text-neutral-600">GSTIN</dt>
            <dd className="font-mono text-xs text-neutral-900">{order.gstin ?? 'Not added'}</dd>
          </div>
          <div>
            <dt className="text-xs text-neutral-600">Requests in total</dt>
            <dd className="text-neutral-900">{user._count.orders}</dd>
          </div>
        </dl>
      </CardBody>
    </Card>
  );
}

function AddressCard({ order }) {
  return (
    <Card>
      <CardHeader title="Delivery address" />
      <CardBody className="text-sm text-neutral-800">
        <p className="font-medium text-neutral-900">{order.contactName}</p>
        <p>{order.addressLine1}</p>
        {order.addressLine2 && <p>{order.addressLine2}</p>}
        <p>
          {order.city}, {order.state} {order.pincode}
        </p>
        <p>{order.country}</p>
      </CardBody>
    </Card>
  );
}

function InternalNotesCard({ order, onSaved }) {
  const toast = useToast();
  const {
    register,
    handleSubmit,
    setError,
    formState: { errors, isSubmitting, isDirty },
    reset,
  } = useForm({
    resolver: zodResolver(orderInternalNotesSchema),
    values: { internalNotes: order.internalNotes ?? '' },
  });

  async function save(values) {
    try {
      const data = await api.patch(`/admin/orders/${order.orderNumber}/notes`, values);
      reset({ internalNotes: data.order.internalNotes ?? '' });
      toast.success('Team notes saved.');
      onSaved(data.order);
    } catch (error) {
      if (!applyServerFieldErrors(error, setError, ['internalNotes'])) toast.error(error.message);
    }
  }

  return (
    <Card>
      <CardHeader
        title={
          <span className="inline-flex items-center gap-1.5">
            <Lock className="size-4 text-neutral-500" aria-hidden="true" /> Team notes
          </span>
        }
        description="Private. Never shown to the customer."
      />
      <CardBody>
        <form noValidate onSubmit={handleSubmit(save)} className="flex flex-col gap-3">
          <TextAreaField
            label="Notes"
            rows={4}
            placeholder="e.g. Partner quoted ₹18,500 for the drum, delivery in 5 days"
            error={errors.internalNotes?.message}
            {...register('internalNotes')}
          />
          <Button type="submit" size="sm" loading={isSubmitting} disabled={!isDirty}>
            Save notes
          </Button>
        </form>
      </CardBody>
    </Card>
  );
}

function DetailSkeleton() {
  return (
    <LoadingRegion label="Loading the order request…" className="flex flex-col gap-6">
      <Skeleton className="h-16 w-2/3 rounded-xl" />
      <div className="grid gap-6 lg:grid-cols-3">
        <Skeleton className="h-96 rounded-2xl lg:col-span-2" />
        <Skeleton className="h-96 rounded-2xl" />
      </div>
    </LoadingRegion>
  );
}

export default function OrderDetailPage() {
  const { orderNumber } = useParams();
  const query = useApiQuery(`/admin/orders/${orderNumber}`);
  const [dialog, setDialog] = useState(null); // 'status' | 'prices' | null
  const order = query.data?.order;
  const breadcrumbs = [
    { label: 'Admin', to: '/admin' },
    { label: 'Order requests', to: '/admin/orders' },
    { label: orderNumber },
  ];

  if (query.error) {
    const missing = query.error.status === 404;
    return (
      <div className="flex flex-col gap-6">
        <PageTitle title={'Order request · Admin'} />
        <PageHeader title={`Order request ${orderNumber}`} breadcrumbs={breadcrumbs} />
        <Card>
          {missing ? (
            <EmptyState
              icon={ClipboardList}
              titleAs="h2"
              title="This order request was not found"
              description="Check the number, or find it in the list."
              action={
                <Link to="/admin/orders" className="font-medium text-primary-700 hover:underline">
                  All order requests
                </Link>
              }
            />
          ) : (
            <ErrorState titleAs="h2" message={query.error.message} onRetry={query.reload} />
          )}
        </Card>
      </div>
    );
  }
  if (!order || order.orderNumber !== orderNumber) return <DetailSkeleton />;

  const saved = (next) => {
    query.setData({ order: next });
    setDialog(null);
  };
  const cancelled = order.status === 'CANCELLED';

  return (
    <div className="flex flex-col gap-6">
      <PageTitle title={`${order.orderNumber} · Admin`} />
      <PageHeader
        title={
          <span className="flex flex-wrap items-center gap-3">
            <span>
              Order request <span className="font-mono whitespace-nowrap">{order.orderNumber}</span>
            </span>
            <OrderStatusBadge status={order.status} />
          </span>
        }
        description={`Sent ${formatDateTime(order.createdAt)} · last change ${formatDateTime(order.updatedAt)}`}
        breadcrumbs={breadcrumbs}
        actions={
          <>
            <Button
              variant="secondary"
              leftIcon={Tag}
              onClick={() => setDialog('prices')}
              disabled={cancelled}
              title={cancelled ? 'Change the status first to edit prices' : undefined}
            >
              Edit prices
            </Button>
            <Button leftIcon={Pencil} onClick={() => setDialog('status')}>
              Change status
            </Button>
          </>
        }
      />

      {order.hasUnpricedItems && !cancelled && (
        <Alert tone="warning" title="Some lines need a price">
          Agree the price with the partner or the customer, then use “Edit prices”. The customer
          sees the prices on their order page.
        </Alert>
      )}
      {cancelled && order.cancelReason && (
        <Alert tone="info" title="Cancelled">
          Reason shown to the customer: {order.cancelReason}
        </Alert>
      )}

      <div className="grid grid-cols-1 items-start gap-6 lg:grid-cols-3">
        <div className="flex min-w-0 flex-col gap-6 lg:col-span-2">
          <ItemsCard order={order} />
          {order.customerNote && (
            <Card>
              <CardHeader title="Note from the customer" />
              <CardBody className="text-sm whitespace-pre-line text-neutral-800">
                {order.customerNote}
              </CardBody>
            </Card>
          )}
          <HistoryCard order={order} />
          <PriceChangesCard order={order} />
          <EmailsCard order={order} onChanged={query.reload} />
        </div>
        <div className="flex min-w-0 flex-col gap-6">
          <CustomerCard order={order} />
          <AddressCard order={order} />
          <InternalNotesCard order={order} onSaved={(next) => query.setData({ order: next })} />
        </div>
      </div>

      <StatusModal
        open={dialog === 'status'}
        onClose={() => setDialog(null)}
        order={order}
        onSaved={saved}
      />
      <PricesModal
        open={dialog === 'prices'}
        onClose={() => setDialog(null)}
        order={order}
        onSaved={saved}
      />
    </div>
  );
}
