// Admin: all order requests, newest first. Status / pricing / customer filters live in
// the web address, so dashboard tiles and the customer page can link to a filtered list.
import { useState } from 'react';
import { ORDER_STATUSES } from '@bhilore/shared/constants/account';
import { ClipboardList } from 'lucide-react';
import { Link, useSearchParams } from 'react-router';
import { ListToolbar } from '../../../components/admin/ListToolbar.jsx';
import { OrderStatusBadge } from '../../../components/status/StatusBadges.jsx';
import { Badge, DataTable, PageHeader, Pagination, SelectField } from '../../../components/ui';
import { useApiQuery } from '../../../hooks/useApiQuery.js';
import { useDebouncedValue } from '../../../hooks/useDebouncedValue.js';
import { formatDateTime, formatINR } from '../../../lib/format.js';
import { PageTitle } from '../../../site/PageTitle.jsx';

const PAGE_SIZE = 20;
const PRICING_OPTIONS = [{ value: 'needs-price', label: 'Needs prices' }];

export default function OrderListPage() {
  const [params, setParams] = useSearchParams();
  const [search, setSearch] = useState('');
  const query = useDebouncedValue(search.trim());
  const status = params.get('status') ?? '';
  const pricing = params.get('pricing') ?? '';
  const customerId = params.get('customerId') ?? '';
  const page = Number(params.get('page')) || 1;

  const apiParams = new URLSearchParams({ page: String(page), pageSize: String(PAGE_SIZE) });
  if (query) apiParams.set('q', query);
  if (status) apiParams.set('status', status);
  if (pricing) apiParams.set('pricing', pricing);
  if (customerId) apiParams.set('customerId', customerId);
  const list = useApiQuery(`/admin/orders?${apiParams}`);

  function update(changes) {
    const next = new URLSearchParams(params);
    for (const [key, value] of Object.entries(changes)) {
      if (value) next.set(key, value);
      else next.delete(key);
    }
    if (!('page' in changes)) next.delete('page');
    setParams(next, { preventScrollReset: true });
  }

  const filtered = Boolean(query || status || pricing || customerId);
  const firstRow = list.data?.items[0];

  const columns = [
    {
      key: 'orderNumber',
      header: 'Request',
      cell: (row) => (
        <div>
          <Link
            to={`/admin/orders/${row.orderNumber}`}
            className="font-mono text-sm font-semibold text-neutral-900 hover:text-primary-700 hover:underline"
          >
            {row.orderNumber}
          </Link>
          <p className="text-xs text-neutral-600">{formatDateTime(row.createdAt)}</p>
        </div>
      ),
    },
    {
      key: 'customer',
      header: 'Customer',
      cell: (row) => (
        <div className="text-sm">
          <p className="font-medium text-neutral-900">{row.companyName}</p>
          <p className="text-xs text-neutral-600">
            {row.contactName} · {row.city}
          </p>
        </div>
      ),
    },
    {
      key: 'items',
      header: 'Items',
      cell: (row) => (
        <div className="max-w-64 text-sm">
          <p className="truncate">{row.productNames.join(', ')}</p>
          <p className="text-xs text-neutral-600">
            {row.itemCount} line{row.itemCount === 1 ? '' : 's'}
          </p>
        </div>
      ),
    },
    {
      key: 'subtotal',
      header: 'Subtotal',
      align: 'right',
      cell: (row) => (
        <div className="flex flex-col items-end gap-1">
          <span className="font-medium tabular-nums">{formatINR(row.subtotal)}</span>
          {row.hasUnpricedItems && row.status !== 'CANCELLED' && (
            <Badge tone="warning">Needs prices</Badge>
          )}
        </div>
      ),
    },
    { key: 'status', header: 'Status', cell: (row) => <OrderStatusBadge status={row.status} /> },
  ];

  return (
    <div className="flex flex-col gap-6">
      <PageTitle title={'Order requests · Admin'} />
      <PageHeader
        title="Order requests"
        description="Requests sent by customers. A request is not a confirmed order until our team confirms it."
        breadcrumbs={[{ label: 'Admin', to: '/admin' }, { label: 'Order requests' }]}
      />

      {customerId && (
        <p className="flex flex-wrap items-center gap-2 text-sm text-neutral-700">
          Showing the requests of{' '}
          <strong className="font-semibold">{firstRow?.companyName ?? 'one customer'}</strong>
          <button
            type="button"
            onClick={() => update({ customerId: '' })}
            className="font-medium text-primary-700 hover:underline"
          >
            Show all customers
          </button>
        </p>
      )}

      <ListToolbar
        search={search}
        onSearchChange={(value) => {
          setSearch(value);
          if (page !== 1) update({});
        }}
        searchPlaceholder="Request number, company, contact, email, mobile or product"
        activeFilters={[status, pricing].filter(Boolean).length}
      >
        <SelectField
          label="Status"
          value={status}
          onChange={(event) => update({ status: event.target.value })}
          placeholder="All statuses"
          options={ORDER_STATUSES}
          className="lg:w-44"
        />
        <SelectField
          label="Prices"
          value={pricing}
          onChange={(event) => update({ pricing: event.target.value })}
          placeholder="All requests"
          options={PRICING_OPTIONS}
          className="lg:w-44"
        />
      </ListToolbar>

      <DataTable
        caption="Order requests"
        columns={columns}
        rows={list.data?.items ?? []}
        rowKey="orderNumber"
        loading={list.loading}
        error={list.error}
        onRetry={list.reload}
        minWidthClass="min-w-[52rem]"
        empty={
          filtered
            ? {
                title: 'No requests match',
                description: 'Try another search or clear the filters.',
              }
            : {
                icon: ClipboardList,
                title: 'No order requests yet',
                description: 'Requests appear here as soon as a customer sends one.',
              }
        }
      />

      {list.data && (
        <Pagination
          page={list.data.page}
          pageSize={list.data.pageSize}
          total={list.data.total}
          onPageChange={(next) => update({ page: String(next) })}
          disabled={list.loading}
        />
      )}
    </div>
  );
}
