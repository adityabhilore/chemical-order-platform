// Admin: blog posts (decision D-064). Drafts are only visible here.
import { useState } from 'react';
import { BLOG_POST_STATUSES } from '@bhilore/shared/constants/content';
import { Newspaper, Plus } from 'lucide-react';
import { Link } from 'react-router';
import { ListToolbar } from '../../../components/admin/ListToolbar.jsx';
import { Thumbnail } from '../../../components/admin/Thumbnail.jsx';
import { BlogStatusBadge } from '../../../components/status/StatusBadges.jsx';
import { ButtonLink, DataTable, PageHeader, Pagination, SelectField } from '../../../components/ui';
import { useApiQuery } from '../../../hooks/useApiQuery.js';
import { useDebouncedValue } from '../../../hooks/useDebouncedValue.js';
import { formatDate, formatDateTime } from '../../../lib/format.js';
import { PageTitle } from '../../../site/PageTitle.jsx';

const PAGE_SIZE = 20;
const STATUS_OPTIONS = [{ value: 'all', label: 'All posts' }, ...BLOG_POST_STATUSES];

export default function AdminBlogListPage() {
  const [search, setSearch] = useState('');
  const [status, setStatus] = useState('all');
  const [page, setPage] = useState(1);
  const query = useDebouncedValue(search.trim());

  const params = new URLSearchParams({ page: String(page), pageSize: String(PAGE_SIZE), status });
  if (query) params.set('q', query);
  const list = useApiQuery(`/admin/blog?${params}`);
  const filtered = Boolean(query) || status !== 'all';

  const columns = [
    {
      key: 'title',
      header: 'Post',
      cell: (row) => (
        <div className="flex min-w-0 items-center gap-3">
          <Thumbnail
            src={row.coverImageUrl}
            alt=""
            width={64}
            ratio="aspect-video"
            className="w-16 shrink-0"
          />
          <div className="min-w-0">
            <Link
              to={`/admin/blog/${row.id}`}
              className="font-medium text-neutral-900 hover:text-primary-700 hover:underline"
            >
              {row.title}
            </Link>
            <p className="truncate text-xs text-neutral-600">/blog/{row.slug}</p>
          </div>
        </div>
      ),
    },
    {
      key: 'tags',
      header: 'Tags',
      cell: (row) => (
        <span className="text-sm text-neutral-700">
          {row.tags.length ? row.tags.join(', ') : '—'}
        </span>
      ),
    },
    {
      key: 'status',
      header: 'Status',
      cell: (row) => (
        <div className="text-sm">
          <BlogStatusBadge status={row.status} />
          {row.status === 'PUBLISHED' && row.publishedAt && (
            <p className="mt-1 text-xs text-neutral-600">since {formatDate(row.publishedAt)}</p>
          )}
        </div>
      ),
    },
    {
      key: 'updatedAt',
      header: 'Last change',
      cell: (row) => (
        <div className="text-sm">
          <p className="whitespace-nowrap">{formatDateTime(row.updatedAt)}</p>
          {row.author && <p className="text-xs text-neutral-600">by {row.author.name}</p>}
        </div>
      ),
    },
  ];

  return (
    <div className="flex flex-col gap-6">
      <PageTitle title="Blog · Admin" />
      <PageHeader
        title="Blog"
        description="Articles for customers. Drafts are only visible here."
        breadcrumbs={[{ label: 'Admin', to: '/admin' }, { label: 'Blog' }]}
        actions={
          <ButtonLink to="/admin/blog/new" leftIcon={Plus}>
            New post
          </ButtonLink>
        }
      />
      <ListToolbar
        search={search}
        onSearchChange={(value) => {
          setSearch(value);
          setPage(1);
        }}
        searchPlaceholder="Title, web address or tag"
      >
        <SelectField
          label="Status"
          value={status}
          onChange={(event) => {
            setStatus(event.target.value);
            setPage(1);
          }}
          options={STATUS_OPTIONS}
          className="lg:w-44"
        />
      </ListToolbar>
      <DataTable
        caption="Blog posts"
        columns={columns}
        rows={list.data?.items ?? []}
        loading={list.loading}
        error={list.error}
        onRetry={list.reload}
        minWidthClass="min-w-[48rem]"
        empty={
          filtered
            ? { title: 'No posts match', description: 'Try another search or status.' }
            : {
                icon: Newspaper,
                title: 'No posts yet',
                description: 'Write guides and news for your customers.',
                action: (
                  <ButtonLink to="/admin/blog/new" leftIcon={Plus}>
                    New post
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
