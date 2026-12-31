// Admin: every email the system tried to send (D-060). Failed order emails can be sent
// again; account emails cannot (their one-time link is not stored).
import { useState } from 'react';
import { Bell } from 'lucide-react';
import { Link, useSearchParams } from 'react-router';
import { ListToolbar } from '../../../components/admin/ListToolbar.jsx';
import { NotificationStatusBadge } from '../../../components/status/StatusBadges.jsx';
import { DataTable, PageHeader, Pagination, SelectField } from '../../../components/ui';
import { useApiQuery } from '../../../hooks/useApiQuery.js';
import { useDebouncedValue } from '../../../hooks/useDebouncedValue.js';
import { formatDateTime } from '../../../lib/format.js';
import {
  NOTIFICATION_STATUSES,
  NOTIFICATION_TYPES,
  notificationTypeLabel,
} from './notificationLabels.js';
import { RetryEmailButton } from './RetryEmailButton.jsx';
import { PageTitle } from '../../../site/PageTitle.jsx';

const PAGE_SIZE = 25;

export default function NotificationLogPage() {
  const [params, setParams] = useSearchParams();
  const [search, setSearch] = useState(() => params.get('q') ?? '');
  const query = useDebouncedValue(search.trim());
  const status = params.get('status') ?? '';
  const type = params.get('type') ?? '';
  const page = Number(params.get('page')) || 1;

  const apiParams = new URLSearchParams({ page: String(page), pageSize: String(PAGE_SIZE) });
  if (query) apiParams.set('q', query);
  if (status) apiParams.set('status', status);
  if (type) apiParams.set('type', type);
  const list = useApiQuery(`/admin/notifications?${apiParams}`);

  function update(changes) {
    const next = new URLSearchParams(params);
    for (const [key, value] of Object.entries(changes)) {
      if (value) next.set(key, value);
      else next.delete(key);
    }
    if (!('page' in changes)) next.delete('page');
    setParams(next, { preventScrollReset: true });
  }

  const counts = list.data?.counts;
  const columns = [
    {
      key: 'type',
      header: 'Email',
      cell: (row) => (
        <div className="text-sm">
          <p className="font-medium text-neutral-900">{notificationTypeLabel(row.type)}</p>
          {row.order && (
            <Link
              to={`/admin/orders/${row.order.orderNumber}`}
              className="font-mono text-xs text-primary-700 hover:underline"
            >
              {row.order.orderNumber}
            </Link>
          )}
          {row.enquiry && (
            <Link
              to={`/admin/enquiries/${row.enquiry.id}`}
              className="text-xs text-primary-700 hover:underline"
            >
              Enquiry from {row.enquiry.name}
            </Link>
          )}
        </div>
      ),
    },
    {
      key: 'recipient',
      header: 'To',
      cell: (row) => <span className="text-sm break-all">{row.recipient}</span>,
    },
    {
      key: 'status',
      header: 'Result',
      cell: (row) => (
        <div className="max-w-72 text-sm">
          <NotificationStatusBadge status={row.status} />
          <p className="mt-1 text-xs text-neutral-600">
            {row.attempts} attempt{row.attempts === 1 ? '' : 's'}
          </p>
          {row.status === 'FAILED' && row.lastError && (
            <p className="mt-0.5 text-xs text-danger-700">{row.lastError}</p>
          )}
        </div>
      ),
    },
    {
      key: 'createdAt',
      header: 'When',
      cell: (row) => <span className="text-sm">{formatDateTime(row.sentAt ?? row.createdAt)}</span>,
    },
    {
      key: 'action',
      header: <span className="sr-only">Action</span>,
      cell: (row) =>
        row.canRetry ? (
          <RetryEmailButton notification={row} onDone={list.reload} />
        ) : row.status === 'FAILED' && !row.order && !row.enquiry ? (
          <span className="text-xs text-neutral-600">Customer can ask for a new link</span>
        ) : null,
    },
  ];

  return (
    <div className="flex flex-col gap-6">
      <PageTitle title={'Notification log · Admin'} />
      <PageHeader
        title="Notification log"
        description={
          counts
            ? `${counts.SENT} sent · ${counts.FAILED} failed · ${counts.PENDING} sending. Order requests and enquiries are saved even when an email fails.`
            : 'Every email the website tried to send. Order requests and enquiries are saved even when an email fails.'
        }
        breadcrumbs={[{ label: 'Admin', to: '/admin' }, { label: 'Notification log' }]}
      />
      <ListToolbar
        search={search}
        onSearchChange={(value) => {
          setSearch(value);
          update({ q: value.trim() });
        }}
        searchPlaceholder="Email address or request number"
        activeFilters={[status, type].filter(Boolean).length}
      >
        <SelectField
          label="Result"
          value={status}
          onChange={(event) => update({ status: event.target.value })}
          placeholder="All results"
          options={NOTIFICATION_STATUSES}
          className="lg:w-40"
        />
        <SelectField
          label="Type"
          value={type}
          onChange={(event) => update({ type: event.target.value })}
          placeholder="All emails"
          options={NOTIFICATION_TYPES}
          className="lg:w-64"
        />
      </ListToolbar>
      <DataTable
        caption="Emails"
        columns={columns}
        rows={list.data?.items ?? []}
        loading={list.loading}
        error={list.error}
        onRetry={list.reload}
        minWidthClass="min-w-[52rem]"
        empty={
          query || status || type
            ? { title: 'No emails match', description: 'Try another search or filter.' }
            : {
                icon: Bell,
                title: 'No emails yet',
                description:
                  'Emails appear here when customers register, send order requests or send enquiries.',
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
