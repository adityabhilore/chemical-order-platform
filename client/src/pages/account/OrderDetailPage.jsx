// One order request: status steps, items (as saved when sent), totals, address,
// "Cancel request" while Pending (D-055) and a WhatsApp link to the team (D-056).
import { useEffect, useState } from 'react';
import { ORDER_STATUSES } from '@bhilore/shared/constants/account';
import { CircleCheck, CircleX, MessageCircle, PackageX } from 'lucide-react';
import { Link, useLocation, useParams } from 'react-router';
import { AddressLines } from '../../components/account/AddressCard.jsx';
import { ReorderButton } from '../../components/account/ReorderButton.jsx';
import { useToast } from '../../components/feedback/toast-context.js';
import { Container } from '../../components/layout/Container.jsx';
import { OrderStatusBadge } from '../../components/status/StatusBadges.jsx';
import {
  Alert,
  Breadcrumbs,
  Button,
  ButtonLink,
  EmptyState,
  ErrorState,
  LoadingRegion,
  Modal,
  Skeleton,
  TextAreaField,
} from '../../components/ui';
import { buttonStyles } from '../../components/ui/button-styles.js';
import { useApiQuery } from '../../hooks/useApiQuery.js';
import { api } from '../../lib/apiClient.js';
import { cn } from '../../lib/cn.js';
import { formatDateTime, formatINR, formatPack, formatPhone } from '../../lib/format.js';
import { PageTitle } from '../../site/PageTitle.jsx';
import { useSite } from '../../site/site-context.js';

const STEPS = ['PENDING', 'CONFIRMED', 'PROCESSING', 'SHIPPED', 'DELIVERED'];
const STATUS_TEXT = Object.fromEntries(ORDER_STATUSES.map((status) => [status.value, status]));

const EMAIL_CHECK_MS = 4000;
const emailText = (order) =>
  ({
    SENT: `We emailed a copy to ${order.email}.`,
    PENDING: `We are emailing a copy to ${order.email}.`,
  })[order.confirmationEmail] ??
  'We could not email you a copy, but your request is saved and our team can see it.';

export default function OrderDetailPage() {
  const { orderNumber } = useParams();
  const location = useLocation();
  const { whatsappLink } = useSite();
  const query = useApiQuery(`/orders/${encodeURIComponent(orderNumber)}`);
  const order = query.data?.order;
  const { setData } = query;
  const justPlaced = location.state?.placed === true;
  const emailPending = justPlaced && order?.confirmationEmail === 'PENDING';
  const [reordered, setReordered] = useState(null); // { orderNumber, added, adjusted, skipped }

  // The email is sent after the order is saved: look once more how it went
  useEffect(() => {
    if (!emailPending) return undefined;
    let current = true;
    const timer = setTimeout(async () => {
      const fresh = await api.get(`/orders/${orderNumber}`).catch(() => null);
      if (!current || !fresh) return;
      const { confirmationEmail } = fresh.order;
      setData((data) => ({ ...data, order: { ...data.order, confirmationEmail } }));
    }, EMAIL_CHECK_MS);
    return () => {
      current = false;
      clearTimeout(timer);
    };
  }, [emailPending, orderNumber, setData]);

  if (query.error) {
    const missing = query.error.status === 404;
    return (
      <Container className="py-10">
        <PageTitle title={'Order request'} />
        <div className="rounded-2xl border border-neutral-200">
          {missing ? (
            <EmptyState
              icon={PackageX}
              titleAs="h1"
              title="Order request not found"
              description="Check the number, or open it from your list of order requests."
              action={<ButtonLink to="/account/orders">My order requests</ButtonLink>}
            />
          ) : (
            <ErrorState titleAs="h1" message={query.error.message} onRetry={query.reload} />
          )}
        </div>
      </Container>
    );
  }

  if (!order || order.orderNumber !== orderNumber) {
    return (
      <Container className="py-10">
        <LoadingRegion label="Loading order request…" className="flex flex-col gap-4">
          <Skeleton className="h-8 w-72" />
          <Skeleton className="h-24 w-full rounded-2xl" />
          <Skeleton className="h-64 w-full rounded-2xl" />
        </LoadingRegion>
      </Container>
    );
  }

  const whatsapp = whatsappLink(
    `Hello, I have a question about my order request ${order.orderNumber}.`,
  );

  return (
    <Container className="py-10">
      <PageTitle title={`Order request ${order.orderNumber}`} />
      <Breadcrumbs
        items={[
          { label: 'My account', to: '/account' },
          { label: 'Order requests', to: '/account/orders' },
          { label: order.orderNumber },
        ]}
      />

      {justPlaced && (
        <Alert tone="success" title="Your order request was sent" className="mt-6">
          {emailText(order)} This is not a confirmed order yet: our team will contact you to confirm
          the price, availability and delivery.
        </Alert>
      )}
      {reordered?.orderNumber === order.orderNumber && <ReorderResult result={reordered} />}

      <div className="mt-6 flex flex-wrap items-start justify-between gap-4">
        <div>
          <h1 className="flex flex-wrap items-center gap-3 text-2xl font-semibold tracking-tight text-neutral-950">
            <span>
              Order request <span className="font-mono whitespace-nowrap">{order.orderNumber}</span>
            </span>
            <OrderStatusBadge status={order.status} />
          </h1>
          <p className="mt-1 text-sm text-neutral-600">
            Sent {formatDateTime(order.createdAt)} · {STATUS_TEXT[order.status]?.description}
          </p>
        </div>
        <div className="flex flex-wrap gap-2">
          {whatsapp && (
            <a
              href={whatsapp}
              target="_blank"
              rel="noreferrer"
              className={buttonStyles({ variant: 'secondary' })}
            >
              <MessageCircle className="size-4" aria-hidden="true" />
              Ask on WhatsApp
              <span className="sr-only"> (opens in a new tab)</span>
            </a>
          )}
          <ReorderButton
            orderNumber={order.orderNumber}
            onResult={(result) => setReordered({ orderNumber: order.orderNumber, ...result })}
          />
          {order.canCancel && (
            <CancelButton orderNumber={order.orderNumber} onCancelled={query.setData} />
          )}
        </div>
      </div>

      <StatusSteps order={order} />

      <div className="mt-8 grid grid-cols-1 items-start gap-6 lg:grid-cols-3">
        <section
          aria-labelledby="items-heading"
          className="rounded-2xl border border-neutral-200 bg-white lg:col-span-2"
        >
          <h2
            id="items-heading"
            className="border-b border-neutral-200 px-5 py-4 text-lg font-semibold text-neutral-950 sm:px-6"
          >
            Items ({order.items.length})
          </h2>
          <ul className="divide-y divide-neutral-100">
            {order.items.map((item) => (
              <li key={item.id} className="flex flex-wrap justify-between gap-3 px-5 py-4 sm:px-6">
                <div className="min-w-0">
                  <Link
                    to={`/products/${item.productSlug}`}
                    className="font-medium text-neutral-900 hover:text-primary-700 hover:underline"
                  >
                    {item.productName}
                  </Link>
                  <p className="text-sm text-neutral-700">
                    {formatPack(item.packSize, item.packUnit, item.packagingType)}
                    {item.gradeName ? ` · ${item.gradeName}` : ''}
                    {item.brandName ? ` · ${item.brandName}` : ''}
                  </p>
                  <p className="font-mono text-xs text-neutral-500">
                    {item.variantSku}
                    {item.casNumber ? ` · CAS ${item.casNumber}` : ''}
                  </p>
                </div>
                <div className="text-sm sm:text-right">
                  <p className="text-neutral-700">
                    {item.quantity} pack{item.quantity === 1 ? '' : 's'}
                    {item.unitPrice ? ` × ${formatINR(item.unitPrice)}` : ''}
                  </p>
                  <p className="font-semibold text-neutral-900 tabular-nums">
                    {item.lineTotal ? (
                      formatINR(item.lineTotal)
                    ) : (
                      <span className="text-accent-700">Request a Quote</span>
                    )}
                  </p>
                </div>
              </li>
            ))}
          </ul>
          <div className="rounded-b-2xl border-t border-neutral-200 bg-neutral-50 px-5 py-4 text-sm sm:px-6">
            <dl className="flex justify-between gap-4">
              <dt className="font-medium text-neutral-900">Subtotal of priced items</dt>
              <dd className="text-lg font-semibold text-neutral-950 tabular-nums">
                {formatINR(order.subtotal)}
              </dd>
            </dl>
            {order.hasUnpricedItems && (
              <p className="mt-1 text-accent-700">
                Items marked &ldquo;Request a Quote&rdquo; will be priced by our team.
              </p>
            )}
            <p className="mt-1 text-xs text-neutral-600">
              Prices as shown when the request was sent, excluding taxes and delivery.
            </p>
          </div>
        </section>

        <div className="flex flex-col gap-6">
          <InfoCard title="Delivery address">
            <AddressLines
              address={{
                ...order.address,
                contactName: order.contactName,
                phone: order.phone,
              }}
              className="text-sm"
            />
          </InfoCard>
          <InfoCard title="Company">
            <dl className="grid gap-2 text-sm">
              {[
                ['Company', order.companyName],
                ['GSTIN', order.gstin ?? 'Not added'],
                ['Email', order.email],
                ['Mobile', formatPhone(order.phone)],
              ].map(([label, value]) => (
                <div key={label}>
                  <dt className="text-xs text-neutral-600">{label}</dt>
                  <dd className="wrap-anywhere text-neutral-900">{value}</dd>
                </div>
              ))}
            </dl>
          </InfoCard>
          {order.customerNote && (
            <InfoCard title="Your note">
              <p className="text-sm whitespace-pre-line text-neutral-800">{order.customerNote}</p>
            </InfoCard>
          )}
          {order.status === 'CANCELLED' && (
            <InfoCard title="Cancellation">
              <p className="text-sm text-neutral-800">{order.cancelReason ?? 'No reason given.'}</p>
            </InfoCard>
          )}
        </div>
      </div>
    </Container>
  );
}

/** After "Order again": what was left out or changed (nothing to say when all went in). */
function ReorderResult({ result: { added, adjusted, skipped } }) {
  if (skipped.length === 0 && adjusted === 0) return null;
  return (
    <div role="status" className="mt-6">
      <Alert
        tone={added ? 'info' : 'warning'}
        title={
          added === 0
            ? 'These items cannot be ordered right now'
            : skipped.length
              ? 'Some items are in your cart, others could not be added'
              : 'The items are in your cart'
        }
      >
        {skipped.length > 0 && (
          <ul className="list-disc pl-5">
            {skipped.map(({ name, reason }, index) => (
              <li key={index}>
                {name}: {reason}
              </li>
            ))}
          </ul>
        )}
        {adjusted > 0 && (
          <p>Some quantities were raised to today&rsquo;s minimum order. Please check them.</p>
        )}
        {added > 0 && (
          <Link to="/cart" className="mt-2 inline-block font-semibold underline">
            View cart
          </Link>
        )}
      </Alert>
    </div>
  );
}

function InfoCard({ title, children }) {
  return (
    <section className="rounded-2xl border border-neutral-200 bg-white p-5">
      <h2 className="text-sm font-semibold text-neutral-950">{title}</h2>
      <div className="mt-3">{children}</div>
    </section>
  );
}

/** Pending → Confirmed → Processing → Shipped → Delivered, with the dates reached. */
function StatusSteps({ order }) {
  const reachedAt = Object.fromEntries(order.history.map((entry) => [entry.status, entry.at]));

  if (order.status === 'CANCELLED') {
    return (
      <div className="mt-6 flex items-center gap-3 rounded-2xl border border-neutral-200 bg-neutral-50 p-4 text-sm">
        <CircleX className="size-5 text-neutral-600" aria-hidden="true" />
        <p className="text-neutral-800">
          Cancelled {reachedAt.CANCELLED ? formatDateTime(reachedAt.CANCELLED) : ''}
        </p>
      </div>
    );
  }

  const current = STEPS.indexOf(order.status);
  return (
    <ol aria-label="Progress" className="mt-6 grid gap-3 sm:grid-cols-5">
      {STEPS.map((step, index) => {
        const done = index <= current;
        return (
          <li
            key={step}
            aria-current={index === current ? 'step' : undefined}
            className={cn(
              'flex items-center gap-2 rounded-xl border p-3 text-sm sm:flex-col sm:items-start',
              done ? 'border-primary-200 bg-primary-50/60' : 'border-neutral-200 bg-white',
            )}
          >
            {done ? (
              <CircleCheck className="size-5 shrink-0 text-primary-600" aria-hidden="true" />
            ) : (
              <span
                aria-hidden="true"
                className="grid size-5 shrink-0 place-items-center rounded-full border border-neutral-450 text-xs leading-none text-neutral-600"
              >
                {index + 1}
              </span>
            )}
            <span>
              <span
                className={cn('block font-medium', done ? 'text-neutral-900' : 'text-neutral-600')}
              >
                {STATUS_TEXT[step].label}
                <span className="sr-only">{done ? ' (done)' : ' (not yet)'}</span>
              </span>
              {reachedAt[step] && (
                <span className="block text-xs text-neutral-600">
                  {formatDateTime(reachedAt[step])}
                </span>
              )}
            </span>
          </li>
        );
      })}
    </ol>
  );
}

/** Cancel with an optional reason (a confirm dialog, as for every destructive action). */
function CancelButton({ orderNumber, onCancelled }) {
  const toast = useToast();
  const [open, setOpen] = useState(false);
  const [reason, setReason] = useState('');
  const [error, setError] = useState(null);
  const [busy, setBusy] = useState(false);

  async function cancel() {
    if (reason.length > 500) {
      setError('Use at most 500 characters');
      return;
    }
    setBusy(true);
    try {
      const data = await api.post(`/orders/${orderNumber}/cancel`, { reason });
      onCancelled(data);
      setOpen(false);
      toast.success('Your order request was cancelled');
    } catch (apiError) {
      setError(apiError.message);
      toast.error(apiError.message);
    } finally {
      setBusy(false);
    }
  }

  return (
    <>
      <Button variant="danger-ghost" onClick={() => setOpen(true)}>
        Cancel request
      </Button>
      <Modal
        open={open}
        onClose={() => setOpen(false)}
        dismissible={!busy}
        size="sm"
        title="Cancel this order request?"
        description="Our team will see that you cancelled it. You can send a new request at any time."
        footer={
          <>
            <Button variant="secondary" onClick={() => setOpen(false)} disabled={busy}>
              Keep request
            </Button>
            <Button variant="danger" loading={busy} onClick={cancel}>
              Cancel request
            </Button>
          </>
        }
      >
        <TextAreaField
          label="Reason"
          optional
          rows={3}
          maxLength={500}
          value={reason}
          onChange={(event) => {
            setReason(event.target.value);
            setError(null);
          }}
          error={error}
        />
      </Modal>
    </>
  );
}
