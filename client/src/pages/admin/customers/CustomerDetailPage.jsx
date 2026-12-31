// Admin: one customer. Details, address book, requests, and block / unblock (D-059).
import { ORDER_STATUSES } from '@bhilore/shared/constants/account';
import { ArrowRight, Ban, CircleCheck, Mail, Phone, Users } from 'lucide-react';
import { Link, useParams } from 'react-router';
import { useConfirm } from '../../../components/feedback/confirm-context.js';
import { useToast } from '../../../components/feedback/toast-context.js';
import { OrderStatusBadge } from '../../../components/status/StatusBadges.jsx';
import {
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
} from '../../../components/ui';
import { useApiQuery } from '../../../hooks/useApiQuery.js';
import { api } from '../../../lib/apiClient.js';
import { formatDateTime, formatINR, formatPhone } from '../../../lib/format.js';
import { PageTitle } from '../../../site/PageTitle.jsx';

function Detail({ label, children }) {
  return (
    <div>
      <dt className="text-xs text-neutral-600">{label}</dt>
      <dd className="mt-0.5 text-sm wrap-anywhere text-neutral-900">{children}</dd>
    </div>
  );
}

function RecentRequests({ customerId }) {
  const list = useApiQuery(`/admin/orders?customerId=${customerId}&pageSize=5`);
  return (
    <Card>
      <CardHeader
        title="Latest order requests"
        actions={
          list.data?.total > 0 && (
            <Link
              to={`/admin/orders?customerId=${customerId}`}
              className="inline-flex items-center gap-1 text-sm font-medium text-primary-700 hover:underline"
            >
              All {list.data.total} <ArrowRight className="size-4" aria-hidden="true" />
            </Link>
          )
        }
      />
      {list.error ? (
        <ErrorState titleAs="h3" message={list.error.message} onRetry={list.reload} />
      ) : !list.data ? (
        <LoadingRegion label="Loading requests…" className="flex flex-col gap-2 p-5">
          <Skeleton className="h-10" />
          <Skeleton className="h-10" />
        </LoadingRegion>
      ) : list.data.items.length === 0 ? (
        <CardBody>
          <p className="text-sm text-neutral-600">No order requests yet.</p>
        </CardBody>
      ) : (
        <ul className="divide-y divide-neutral-100">
          {list.data.items.map((order) => (
            <li key={order.orderNumber}>
              <Link
                to={`/admin/orders/${order.orderNumber}`}
                className="flex flex-wrap items-center justify-between gap-3 px-5 py-3 hover:bg-neutral-50 sm:px-6"
              >
                <div className="min-w-0">
                  <p className="font-mono text-sm font-semibold text-neutral-900">
                    {order.orderNumber}
                  </p>
                  <p className="text-xs text-neutral-600">{formatDateTime(order.createdAt)}</p>
                </div>
                <div className="flex items-center gap-3">
                  <span className="text-sm tabular-nums">{formatINR(order.subtotal)}</span>
                  <OrderStatusBadge status={order.status} />
                </div>
              </Link>
            </li>
          ))}
        </ul>
      )}
    </Card>
  );
}

export default function CustomerDetailPage() {
  const { id } = useParams();
  const query = useApiQuery(`/admin/customers/${id}`);
  const confirm = useConfirm();
  const toast = useToast();
  const customer = query.data?.customer;
  const company = customer?.customerProfile?.companyName ?? customer?.name;
  const breadcrumbs = [
    { label: 'Admin', to: '/admin' },
    { label: 'Customers', to: '/admin/customers' },
    { label: company ?? 'Customer' },
  ];

  async function setAccess(isActive) {
    const done = await confirm(
      isActive
        ? {
            title: `Unblock ${company}?`,
            description: 'They can log in and send order requests again.',
            confirmLabel: 'Unblock',
            onConfirm: () => api.patch(`/admin/customers/${id}/status`, { isActive: true }),
          }
        : {
            title: `Block ${company}?`,
            description:
              'They are logged out on every device at once and cannot log in or send order requests. Their existing requests stay. You can unblock them later.',
            confirmLabel: 'Block account',
            tone: 'danger',
            onConfirm: () => api.patch(`/admin/customers/${id}/status`, { isActive: false }),
          },
    );
    if (done) {
      query.reload();
      toast.success(isActive ? 'Account unblocked.' : 'Account blocked.');
    }
  }

  if (query.error) {
    return (
      <div className="flex flex-col gap-6">
        <PageTitle title={'Customer · Admin'} />
        <PageHeader title="Customer" breadcrumbs={breadcrumbs} />
        <Card>
          {query.error.status === 404 ? (
            <EmptyState
              icon={Users}
              titleAs="h2"
              title="This customer was not found"
              action={
                <Link
                  to="/admin/customers"
                  className="font-medium text-primary-700 hover:underline"
                >
                  All customers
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
  if (!customer || customer.id !== id) {
    return (
      <LoadingRegion label="Loading the customer…" className="flex flex-col gap-6">
        <Skeleton className="h-16 w-1/2 rounded-xl" />
        <div className="grid gap-6 lg:grid-cols-3">
          <Skeleton className="h-72 rounded-2xl lg:col-span-2" />
          <Skeleton className="h-72 rounded-2xl" />
        </div>
      </LoadingRegion>
    );
  }

  const counts = customer.ordersByStatus;
  return (
    <div className="flex flex-col gap-6">
      <PageTitle title={`${company} · Admin`} />
      <PageHeader
        title={
          <span className="flex flex-wrap items-center gap-3">
            {company}
            {customer.isActive ? (
              <Badge tone="success" dot>
                Active
              </Badge>
            ) : (
              <Badge tone="danger" dot>
                Blocked
              </Badge>
            )}
          </span>
        }
        description={`Customer since ${formatDateTime(customer.createdAt)}`}
        breadcrumbs={breadcrumbs}
        actions={
          customer.isActive ? (
            <Button variant="danger-ghost" leftIcon={Ban} onClick={() => setAccess(false)}>
              Block account
            </Button>
          ) : (
            <Button variant="secondary" leftIcon={CircleCheck} onClick={() => setAccess(true)}>
              Unblock account
            </Button>
          )
        }
      />

      <div className="grid grid-cols-1 items-start gap-6 lg:grid-cols-3">
        <div className="flex min-w-0 flex-col gap-6 lg:col-span-2">
          <Card>
            <CardHeader title="Details" description="Entered by the customer" />
            <CardBody>
              <dl className="grid gap-4 sm:grid-cols-2">
                <Detail label="Contact person">{customer.name}</Detail>
                <Detail label="Company">{customer.customerProfile?.companyName ?? '–'}</Detail>
                <Detail label="Email">
                  <a
                    href={`mailto:${customer.email}`}
                    className="inline-flex items-center gap-1.5 break-all text-primary-700 hover:underline"
                  >
                    <Mail className="size-4 shrink-0" aria-hidden="true" />
                    {customer.email}
                  </a>
                  <span className="mt-1 block">
                    {customer.emailVerifiedAt ? (
                      <Badge tone="success">Confirmed</Badge>
                    ) : (
                      <Badge tone="warning">Not confirmed</Badge>
                    )}
                  </span>
                </Detail>
                <Detail label="Mobile">
                  {customer.phone ? (
                    <a
                      href={`tel:+91${customer.phone}`}
                      className="inline-flex items-center gap-1.5 text-primary-700 hover:underline"
                    >
                      <Phone className="size-4 shrink-0" aria-hidden="true" />
                      {formatPhone(customer.phone)}
                    </a>
                  ) : (
                    '–'
                  )}
                </Detail>
                <Detail label="GSTIN">
                  <span className="font-mono">
                    {customer.customerProfile?.gstin ?? 'Not added'}
                  </span>
                </Detail>
                <Detail label="Last login">
                  {customer.lastLoginAt ? formatDateTime(customer.lastLoginAt) : 'Never'}
                </Detail>
              </dl>
            </CardBody>
          </Card>
          <RecentRequests customerId={customer.id} />
        </div>

        <div className="flex min-w-0 flex-col gap-6">
          <Card>
            <CardHeader title="Requests by status" />
            <ul className="divide-y divide-neutral-100">
              {ORDER_STATUSES.map((status) => (
                <li
                  key={status.value}
                  className="flex items-center justify-between px-5 py-2.5 sm:px-6"
                >
                  <OrderStatusBadge status={status.value} />
                  <span className="text-sm font-medium tabular-nums">
                    {counts[status.value] ?? 0}
                  </span>
                </li>
              ))}
            </ul>
          </Card>
          <Card>
            <CardHeader title={`Addresses (${customer.addresses.length})`} />
            {customer.addresses.length === 0 ? (
              <CardBody>
                <p className="text-sm text-neutral-600">No saved addresses.</p>
              </CardBody>
            ) : (
              <ul className="divide-y divide-neutral-100">
                {customer.addresses.map((address) => (
                  <li key={address.id} className="px-5 py-3 text-sm text-neutral-800 sm:px-6">
                    <p className="flex flex-wrap items-center gap-2 font-medium text-neutral-900">
                      {address.label ?? address.contactName}
                      {address.isDefault && <Badge tone="primary">Default</Badge>}
                    </p>
                    {address.label && <p>{address.contactName}</p>}
                    <p>
                      {address.line1}
                      {address.line2 ? `, ${address.line2}` : ''}
                    </p>
                    <p>
                      {address.city}, {address.state} {address.pincode}
                    </p>
                    <p className="text-neutral-600">{formatPhone(address.phone)}</p>
                  </li>
                ))}
              </ul>
            )}
          </Card>
        </div>
      </div>
    </div>
  );
}
