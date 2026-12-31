// Public blog list (decision D-064): published articles, newest first, filter by tag.
import { Newspaper, X } from 'lucide-react';
import { Link, useSearchParams } from 'react-router';
import { BlogCard, BlogCardSkeleton } from '../../../components/content/BlogCard.jsx';
import { Container } from '../../../components/layout/Container.jsx';
import { PageBanner } from '../../../components/storefront/PageBanner.jsx';
import { EmptyState, ErrorState, LoadingRegion, Pagination } from '../../../components/ui';
import { useApiQuery } from '../../../hooks/useApiQuery.js';
import { PageTitle } from '../../../site/PageTitle.jsx';

const PAGE_SIZE = 9;

export default function BlogListPage() {
  const [params, setParams] = useSearchParams();
  const tag = params.get('tag') ?? '';
  const page = Number(params.get('page')) || 1;
  const search = new URLSearchParams({ pageSize: String(PAGE_SIZE), page: String(page) });
  if (tag) search.set('tag', tag);
  const { data, error, loading, reload } = useApiQuery(`/blog?${search}`);

  function goToPage(next) {
    const updated = new URLSearchParams(params);
    if (next > 1) updated.set('page', String(next));
    else updated.delete('page');
    setParams(updated);
    window.scrollTo({ top: 0, behavior: 'smooth' });
  }

  return (
    <>
      <PageTitle title={tag ? `Articles about ${tag}` : 'Blog'} />
      <PageBanner
        breadcrumbs={[{ label: 'Home', to: '/home' }, { label: 'Blog' }]}
        eyebrow="Blog"
        title="Guides and updates"
        text="Articles from our team about products, storage, handling and ordering."
      >
        {tag && (
          <p className="mt-6 flex items-center gap-2 text-sm text-neutral-700">
            Showing articles tagged
            <Link
              to="/blog"
              className="inline-flex items-center gap-1 rounded-full bg-accent-100 px-3 py-1 font-semibold text-accent-800 hover:bg-accent-200"
            >
              #{tag}
              <X className="size-3.5" aria-hidden="true" />
              <span className="sr-only"> (show all articles)</span>
            </Link>
          </p>
        )}
      </PageBanner>

      <Container className="py-12 sm:py-16">
        {error && !data ? (
          <ErrorState onRetry={reload} />
        ) : !data ? (
          <LoadingRegion
            label="Loading articles…"
            className="grid gap-6 sm:grid-cols-2 lg:grid-cols-3"
          >
            {Array.from({ length: 6 }, (_, index) => (
              <BlogCardSkeleton key={index} />
            ))}
          </LoadingRegion>
        ) : data.items.length === 0 ? (
          <div className="rounded-2xl border border-neutral-200">
            <EmptyState
              icon={Newspaper}
              titleAs="h2"
              title={tag ? 'No articles with this tag' : 'No articles yet'}
              description={
                tag
                  ? 'Try another tag, or see all articles.'
                  : 'Our team has not published any articles yet. Please check back later.'
              }
              action={
                tag ? (
                  <Link to="/blog" className="font-semibold text-primary-700 hover:underline">
                    Show all articles
                  </Link>
                ) : null
              }
            />
          </div>
        ) : (
          <>
            <ul className="grid gap-6 sm:grid-cols-2 lg:grid-cols-3" aria-busy={loading}>
              {data.items.map((post) => (
                <li key={post.id}>
                  <BlogCard post={post} headingLevel="h2" />
                </li>
              ))}
            </ul>
            {data.total > data.pageSize && (
              <div className="mt-10">
                <Pagination
                  page={data.page}
                  pageSize={data.pageSize}
                  total={data.total}
                  onPageChange={goToPage}
                  disabled={loading}
                />
              </div>
            )}
          </>
        )}
      </Container>
    </>
  );
}
