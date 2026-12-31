import { useState } from 'react';
import { FlaskConical, Pencil, Plus } from 'lucide-react';
import { Link } from 'react-router';
import { PRODUCT_SOURCE_TYPES, PRODUCT_STATUSES } from '@bhilore/shared/constants/catalogue';
import { ListToolbar } from '../../../components/admin/ListToolbar.jsx';
import { Thumbnail } from '../../../components/admin/Thumbnail.jsx';
import { ProductStatusBadge } from '../../../components/status/StatusBadges.jsx';
import { ButtonLink, DataTable, PageHeader, Pagination, SelectField } from '../../../components/ui';
import { useApiQuery } from '../../../hooks/useApiQuery.js';
import { useDebouncedValue } from '../../../hooks/useDebouncedValue.js';
import { formatDate } from '../../../lib/format.js';
import { categoryOptions } from '../../../lib/forms.js';
import { PriceRange, SourceBadge } from './productUi.jsx';
import { PageTitle } from '../../../site/PageTitle.jsx';

const PAGE_SIZE = 20;

/** Phones and tablets: one product as a card; the whole card opens the edit page. */
function ProductRowCard({ product }) {
  return (
    <article className="relative flex h-full gap-3 rounded-2xl border border-neutral-200/80 bg-white p-4 shadow-sm">
      <Thumbnail src={product.image?.url} width={56} className="size-14 shrink-0" />
      <div className="min-w-0 flex-1 text-sm">
        <div className="flex items-start justify-between gap-2">
          <h2 className="min-w-0 font-medium wrap-anywhere text-neutral-900">
            <Link
              to={`/admin/products/${product.id}`}
              className="after:absolute after:inset-0 focus-visible:outline-none focus-visible:after:rounded-2xl focus-visible:after:ring-2 focus-visible:after:ring-primary-500"
            >
              {product.name}
            </Link>
          </h2>
          <ProductStatusBadge status={product.status} />
        </div>
        <p className="mt-0.5 text-xs text-neutral-600">
          {[product.category.name, product.casNumber && `CAS ${product.casNumber}`]
            .filter(Boolean)
            .join(' · ')}
        </p>
        <div className="mt-3 flex flex-wrap items-end justify-between gap-2">
          <PriceRange {...product} />
          <SourceBadge sourceType={product.sourceType} />
        </div>
      </div>
    </article>
  );
}

export default function ProductListPage() {
  const [search, setSearch] = useState('');
  const [filters, setFilters] = useState({ status: '', categoryId: '', sourceType: '' });
  const [page, setPage] = useState(1);
  const query = useDebouncedValue(search.trim());

  const params = new URLSearchParams({ page: String(page), pageSize: String(PAGE_SIZE) });
  if (query) params.set('q', query);
  for (const [key, value] of Object.entries(filters)) if (value) params.set(key, value);

  const list = useApiQuery(`/admin/products?${params}`);
  const options = useApiQuery('/admin/options');

  const setFilter = (key) => (event) => {
    setFilters((current) => ({ ...current, [key]: event.target.value }));
    setPage(1);
  };
  const filtered = Boolean(query) || Object.values(filters).some(Boolean);

  const columns = [
    {
      key: 'name',
      header: 'Product',
      cell: (row) => (
        <div className="flex items-center gap-3">
          <Thumbnail src={row.image?.url} width={44} className="size-11 shrink-0" />
          <div className="min-w-0">
            <Link
              to={`/admin/products/${row.id}`}
              className="font-medium text-neutral-900 hover:text-primary-700 hover:underline"
            >
              {row.name}
            </Link>
            <p className="text-xs text-neutral-600">
              {row.casNumber ? `CAS ${row.casNumber}` : 'No CAS number'}
            </p>
          </div>
        </div>
      ),
    },
    {
      key: 'category',
      header: 'Category',
      cell: (row) => (
        <div className="text-sm">
          <p>{row.category.name}</p>
          {row.brand && <p className="text-xs text-neutral-600">{row.brand.name}</p>}
        </div>
      ),
    },
    {
      key: 'variants',
      header: 'Variants',
      cell: (row) => `${row.activeVariantCount} active of ${row.variantCount}`,
    },
    { key: 'price', header: 'Price per pack', cell: (row) => <PriceRange {...row} /> },
    { key: 'source', header: 'Source', cell: (row) => <SourceBadge sourceType={row.sourceType} /> },
    { key: 'status', header: 'Status', cell: (row) => <ProductStatusBadge status={row.status} /> },
    { key: 'updatedAt', header: 'Updated', cell: (row) => formatDate(row.updatedAt) },
    {
      key: 'actions',
      header: <span className="sr-only">Actions</span>,
      align: 'right',
      cell: (row) => (
        <ButtonLink
          to={`/admin/products/${row.id}`}
          variant="secondary"
          size="sm"
          leftIcon={Pencil}
          aria-label={`Edit ${row.name}`}
        >
          Edit
        </ButtonLink>
      ),
    },
  ];

  return (
    <div className="flex flex-col gap-6">
      <PageTitle title={'Products · Admin'} />
      <PageHeader
        title="Products"
        description="One combined catalogue. Source and seller are private and never shown to customers."
        breadcrumbs={[{ label: 'Admin', to: '/admin' }, { label: 'Products' }]}
        actions={
          <ButtonLink to="/admin/products/new" leftIcon={Plus}>
            Add product
          </ButtonLink>
        }
      />

      <ListToolbar
        search={search}
        onSearchChange={(value) => {
          setSearch(value);
          setPage(1);
        }}
        searchPlaceholder="Name, CAS number, synonym or SKU"
        activeFilters={Object.values(filters).filter(Boolean).length}
      >
        <SelectField
          label="Status"
          value={filters.status}
          onChange={setFilter('status')}
          placeholder="All statuses"
          options={PRODUCT_STATUSES}
          className="lg:w-40"
        />
        <SelectField
          label="Category"
          value={filters.categoryId}
          onChange={setFilter('categoryId')}
          placeholder="All categories"
          options={categoryOptions(options.data?.categories)}
          className="lg:w-52"
        />
        <SelectField
          label="Source (private)"
          value={filters.sourceType}
          onChange={setFilter('sourceType')}
          placeholder="All sources"
          options={PRODUCT_SOURCE_TYPES}
          className="lg:w-52"
        />
      </ListToolbar>

      <DataTable
        caption="Products"
        columns={columns}
        rows={list.data?.items ?? []}
        loading={list.loading}
        error={list.error}
        onRetry={list.reload}
        minWidthClass="min-w-[62rem]"
        renderCard={(row) => <ProductRowCard product={row} />}
        empty={
          filtered
            ? {
                title: 'No products match',
                description: 'Try another search or clear the filters.',
              }
            : {
                icon: FlaskConical,
                title: 'No products yet',
                description: 'Add categories and grades first, then add your first product.',
                action: (
                  <ButtonLink to="/admin/products/new" leftIcon={Plus}>
                    Add product
                  </ButtonLink>
                ),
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
