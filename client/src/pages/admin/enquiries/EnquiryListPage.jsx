// Admin: enquiries from the Contact page and "Ask about this product" (decision D-065).
import { useState } from 'react';
import { ENQUIRY_STATUSES } from '@bhilore/shared/constants/content';
import { Inbox } from 'lucide-react';
import { Link, useSearchParams } from 'react-router';
import { ListToolbar } from '../../../components/admin/ListToolbar.jsx';
import { EnquiryStatusBadge } from '../../../components/status/StatusBadges.jsx';
import { DataTable, PageHeader, Pagination, SelectField } from '../../../components/ui';
import { useApiQuery } from '../../../hooks/useApiQuery.js';
import { useDebouncedValue } from '../../../hooks/useDebouncedValue.js';
import { formatDateTime, formatPhone } from '../../../lib/format.js';
import { PageTitle } from '../../../site/PageTitle.jsx';

const PAGE_SIZE = 20;
const STATUS_OPTIONS = [{ value: 'all', label: 'All statuses' }, ...ENQUIRY_STATUSES];

export default function EnquiryListPage() {
  const [params, setParams] = useSearchParams();
  const status = params.get('status') ?? 'all';
  const [search, setSearch] = useState('');
  const [page, setPage] = useState(1);
  const query = useDebouncedValue(search.trim());

  const listParams = new URLSearchParams({
    page: String(page),
    pageSize: String(PAGE_SIZE),
    status,
  });
  if (query) listParams.set('q', query);
  const list = useApiQuery(`/admin/enquiries?${listParams}`);
  const counts = list.data?.counts;
  const filtered = Boolean(query) || status !== 'all';

  const columns = [
    {
      key: 'from',
      header: 'From',
      cell: (row) => (
        <div className="min-w-0">
          <Link
            to={`/admin/enquiries/${row.id}`}
            className="font-medium text-neutral-900 hover:text-primary-700 hover:underline"
          >
            {row.name}
          </Link>
          {row.companyName && <p className="text-xs text-neutral-600">{row.companyName}</p>}
        </div>
      ),
    },
    {
      key: 'message',
      header: 'Message',
      cell: (row) => (
        <div className="max-w-md text-sm">
          {row.productName && (
            <p className="text-xs font-semibold text-primary-700">About {row.productName}</p>
          )}
          <p className="line-clamp-2 text-neutral-700">{row.preview}</p>
        </div>
      ),
    },
    {
      key: 'contact',
      header: 'Contact',
      cell: (row) => (
        <div className="text-sm">
          <p className="break-all">{row.email}</p>
          {row.phone && <p className="text-xs text-neutral-600">{formatPhone(row.phone)}</p>}
        </div>
      ),
    },
    { key: 'status', header: 'Status', cell: (row) => <EnquiryStatusBadge status={row.status} /> },
    {
      key: 'createdAt',
      header: 'Received',
      cell: (row) => (
        <span className="text-sm whitespace-nowrap">{formatDateTime(row.createdAt)}</span>
      ),
    },
  ];

  return (
    <div className="flex flex-col gap-6">
      <PageTitle title="Enquiries · Admin" />
      <PageHeader
        title="Enquiries"
        description={
          counts
            ? `${counts.NEW} new · ${counts.IN_PROGRESS} in progress · ${counts.CLOSED} closed. Messages from the Contact page and product pages.`
            : 'Messages from the Contact page and product pages.'
        }
        breadcrumbs={[{ label: 'Admin', to: '/admin' }, { label: 'Enquiries' }]}
      />
      <ListToolbar
        search={search}
        onSearchChange={(value) => {
          setSearch(value);
          setPage(1);
        }}
        searchPlaceholder="Name, company, email, mobile or product"
      >
        <SelectField
          label="Status"
          value={status}
          onChange={(event) => {
            const next = new URLSearchParams(params);
            if (event.target.value === 'all') next.delete('status');
            else next.set('status', event.target.value);
            setParams(next, { replace: true });
            setPage(1);
          }}
          options={STATUS_OPTIONS}
          className="lg:w-44"
        />
      </ListToolbar>
      <DataTable
        caption="Enquiries"
        columns={columns}
        rows={list.data?.items ?? []}
        loading={list.loading}
        error={list.error}
        onRetry={list.reload}
        minWidthClass="min-w-[56rem]"
        empty={
          filtered
            ? { title: 'No enquiries match', description: 'Try another search or status.' }
            : {
                icon: Inbox,
                title: 'No enquiries yet',
                description: 'Messages sent from the Contact page and product pages appear here.',
              }
        }
      />
      {list.data && (
        <Pagination
          page={list.data.page}
          pageSize={list.data.pageSize}
          total={list.data.total}
          onPageChange={setPage}
          disabled={list.loading}
        />
      )}
    </div>
  );
}
