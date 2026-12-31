// The customer's order requests, newest first, with a status filter.
import { ORDER_STATUSES } from '@bhilore/shared/constants/account';
import { ChevronRight, ClipboardList } from 'lucide-react';
import { Link, useSearchParams } from 'react-router';
import { Container } from '../../components/layout/Container.jsx';
import { OrderStatusBadge } from '../../components/status/StatusBadges.jsx';
import {
  Button,
  ButtonLink,
  EmptyState,
  ErrorState,
  LoadingRegion,
  Pagination,
  SelectField,
  Skeleton,
} from '../../components/ui';
import { useApiQuery } from '../../hooks/useApiQuery.js';
import { formatDateTime, formatINR } from '../../lib/format.js';
import { PageTitle } from '../../site/PageTitle.jsx';

const PAGE_SIZE = 10;
const STATUS_OPTIONS = [
  { value: '', label: 'All statuses' },
  ...ORDER_STATUSES.map(({ value, label }) => ({ value, label })),
];

export default function OrdersPage() {
  const [params, setParams] = useSearchParams();
  const status = params.get('status') ?? '';
  const page = Number(params.get('page')) || 1;
  const query = useApiQuery(
    `/orders?pageSize=${PAGE_SIZE}&page=${page}${status ? `&status=${status}` : ''}`,
  );
  const data = query.data;

  function update(next) {
    const merged = new URLSearchParams(params);
    for (const [key, value] of Object.entries(next)) {
      if (value) merged.set(key, value);
      else merged.delete(key);
    }
    setParams(merged, { flushSync: true });
  }

  return (
    <Container className="py-10">
      <PageTitle title={'My order requests'} />
      <div className="flex flex-wrap items-end justify-between gap-4">
        <div>
          <h1 className="text-2xl font-semibold tracking-tight text-neutral-950">Order requests</h1>
          <p className="mt-1 text-sm text-neutral-600">
            Every request you send, with its status. Our team updates the status as it moves on.
          </p>
        </div>
        <SelectField
          label="Status"
          value={status}
          options={STATUS_OPTIONS}
          onChange={(event) => update({ status: event.target.value, page: '' })}
          className="w-48"
        />
      </div>

      <div className="mt-6">
        {query.error && !data ? (
          <div className="rounded-2xl border border-neutral-200">
            <ErrorState titleAs="h2" message={query.error.message} onRetry={query.reload} />
          </div>
        ) : !data ? (
          <LoadingRegion label="Loading order requests…" className="flex flex-col gap-3">
            {Array.from({ length: 3 }, (_, index) => (
              <Skeleton key={index} className="h-24 rounded-2xl" />
            ))}
          </LoadingRegion>
        ) : data.items.length === 0 ? (
          <div className="rounded-2xl border border-neutral-200">
            <EmptyState
              icon={ClipboardList}
              titleAs="h2"
              title={status ? 'No order requests with this status' : 'No order requests yet'}
              description={
                status
                  ? 'Choose another status to see your other requests.'
                  : 'Browse the catalogue, add products to your cart and send your first request.'
              }
              action={
                status ? (
                  <Button variant="secondary" onClick={() => update({ status: '', page: '' })}>
                    Show all requests
                  </Button>
                ) : (
                  <ButtonLink to="/products">Browse products</ButtonLink>
                )
              }
            />
          </div>
        ) : (
          <>
            <ul className={`flex flex-col gap-3 ${query.loading ? 'opacity-60' : ''}`}>
              {data.items.map((order) => (
                <li key={order.orderNumber}>
                  <Link
                    to={`/account/orders/${order.orderNumber}`}
                    className="group flex items-center gap-4 rounded-2xl border border-neutral-200 bg-white p-4 transition-colors hover:border-primary-200 hover:bg-primary-50/30 sm:p-5"
                  >
                    <div className="min-w-0 flex-1">
                      <div className="flex flex-wrap items-center gap-2">
                        <span className="font-mono text-sm font-semibold text-neutral-900">
                          {order.orderNumber}
                        </span>
                        <OrderStatusBadge status={order.status} />
                      </div>
                      <p className="mt-1 truncate text-sm text-neutral-700">
                        {order.productNames.join(', ')}
                        {order.itemCount > order.productNames.length
                          ? ` and ${order.itemCount - order.productNames.length} more`
                          : ''}
                      </p>
                      <p className="mt-0.5 text-xs text-neutral-600">
                        Sent {formatDateTime(order.createdAt)} · {order.itemCount} item
                        {order.itemCount === 1 ? '' : 's'}
                      </p>
                    </div>
                    <div className="text-right text-sm">
                      <p className="font-semibold text-neutral-900 tabular-nums">
                        {formatINR(order.subtotal)}
                      </p>
                      {order.hasUnpricedItems && (
                        <p className="text-xs text-accent-700">+ items on quote</p>
                      )}
                    </div>
                    <ChevronRight
                      className="size-5 shrink-0 text-neutral-400 group-hover:text-primary-600"
                      aria-hidden="true"
                    />
                  </Link>
                </li>
              ))}
            </ul>
            {data.total > data.pageSize && (
              <div className="mt-6">
                <Pagination
                  page={data.page}
                  pageSize={data.pageSize}
                  total={data.total}
                  onPageChange={(next) => update({ page: next > 1 ? String(next) : '' })}
                  disabled={query.loading}
                />
              </div>
            )}
          </>
        )}
      </div>
    </Container>
  );
}
