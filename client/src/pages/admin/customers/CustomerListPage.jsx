// Admin: customer accounts (D-059). Look-up only; customers own their details.
import { useState } from 'react';
import { Users } from 'lucide-react';
import { Link } from 'react-router';
import { ActiveFilter, ListToolbar } from '../../../components/admin/ListToolbar.jsx';
import { Badge, DataTable, PageHeader, Pagination } from '../../../components/ui';
import { useApiQuery } from '../../../hooks/useApiQuery.js';
import { useDebouncedValue } from '../../../hooks/useDebouncedValue.js';
import { formatDate, formatPhone } from '../../../lib/format.js';
import { PageTitle } from '../../../site/PageTitle.jsx';

const PAGE_SIZE = 20;

export default function CustomerListPage() {
  const [search, setSearch] = useState('');
  const [status, setStatus] = useState('all');
  const [page, setPage] = useState(1);
  const query = useDebouncedValue(search.trim());

  const params = new URLSearchParams({ page: String(page), pageSize: String(PAGE_SIZE), status });
  if (query) params.set('q', query);
  const list = useApiQuery(`/admin/customers?${params}`);
  const filtered = Boolean(query) || status !== 'all';

  const columns = [
    {
      key: 'name',
      header: 'Customer',
      cell: (row) => (
        <div className="min-w-0">
          <Link
            to={`/admin/customers/${row.id}`}
            className="font-medium text-neutral-900 hover:text-primary-700 hover:underline"
          >
            {row.customerProfile?.companyName ?? row.name}
          </Link>
          <p className="text-xs text-neutral-600">{row.name}</p>
        </div>
      ),
    },
    {
      key: 'contact',
      header: 'Contact',
      cell: (row) => (
        <div className="text-sm">
          <p className="break-all">{row.email}</p>
          <p className="text-xs text-neutral-600">{formatPhone(row.phone)}</p>
        </div>
      ),
    },
    {
      key: 'orders',
      header: 'Requests',
      align: 'right',
      cell: (row) => (
        <div className="text-sm">
          <p className="tabular-nums">{row.orderCount}</p>
          {row.lastOrderAt && (
            <p className="text-xs text-neutral-600">last {formatDate(row.lastOrderAt)}</p>
          )}
        </div>
      ),
    },
    {
      key: 'account',
      header: 'Account',
      cell: (row) => (
        <div className="flex flex-wrap gap-1.5">
          {row.isActive ? (
            <Badge tone="success" dot>
              Active
            </Badge>
          ) : (
            <Badge tone="danger" dot>
              Blocked
            </Badge>
          )}
          {!row.emailVerifiedAt && <Badge tone="warning">Email not confirmed</Badge>}
        </div>
      ),
    },
    { key: 'createdAt', header: 'Joined', cell: (row) => formatDate(row.createdAt) },
  ];

  return (
    <div className="flex flex-col gap-6">
      <PageTitle title={'Customers · Admin'} />
      <PageHeader
        title="Customers"
        description="Business accounts that can send order requests."
        breadcrumbs={[{ label: 'Admin', to: '/admin' }, { label: 'Customers' }]}
      />
      <ListToolbar
        search={search}
        onSearchChange={(value) => {
          setSearch(value);
          setPage(1);
        }}
        searchPlaceholder="Company, name, email, mobile or GSTIN"
      >
        <ActiveFilter
          value={status}
          onChange={(value) => {
            setStatus(value);
            setPage(1);
          }}
        />
      </ListToolbar>
      <DataTable
        caption="Customers"
        columns={columns}
        rows={list.data?.items ?? []}
        loading={list.loading}
        error={list.error}
        onRetry={list.reload}
        minWidthClass="min-w-[48rem]"
        empty={
          filtered
            ? { title: 'No customers match', description: 'Try another search or filter.' }
            : {
                icon: Users,
                title: 'No customers yet',
                description: 'Customers appear here when they create an account on the website.',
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
