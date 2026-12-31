// Information pages written in Admin > Pages & policies (decisions D-063, D-072): About us, privacy,
// returns, terms and shipping. Only published pages can be opened.
import { CalendarDays, FileQuestion } from 'lucide-react';
import { useLocation } from 'react-router';
import { FormattedHtml } from '../../components/content/FormattedHtml.jsx';
import { Container } from '../../components/layout/Container.jsx';
import { PageBanner } from '../../components/storefront/PageBanner.jsx';
import { ButtonLink, EmptyState, ErrorState, LoadingRegion, Skeleton } from '../../components/ui';
import { useApiQuery } from '../../hooks/useApiQuery.js';
import { formatDateLong } from '../../lib/format.js';
import { PageTitle } from '../../site/PageTitle.jsx';

export default function InfoPage() {
  const slug = useLocation().pathname.replace(/^\/+|\/+$/g, '');
  const query = useApiQuery(`/site/pages/${encodeURIComponent(slug)}`);

  if (query.error) {
    const missing = query.error.status === 404;
    return (
      <Container className="py-16">
        <PageTitle title={missing ? 'Page not available' : 'Information'} />
        <div className="rounded-2xl border border-neutral-200">
          {missing ? (
            <EmptyState
              icon={FileQuestion}
              titleAs="h1"
              title="This page is not available yet"
              description="Our team has not published it yet. Please contact us if you need this information."
              action={<ButtonLink to="/contact">Contact us</ButtonLink>}
            />
          ) : (
            <ErrorState titleAs="h1" message={query.error.message} onRetry={query.reload} />
          )}
        </div>
      </Container>
    );
  }

  const page = query.data?.page;
  if (!page || page.slug !== slug) {
    return (
      <Container className="max-w-3xl py-12">
        <LoadingRegion label="Loading page…" className="flex flex-col gap-4">
          <Skeleton className="h-12 w-2/3" />
          <Skeleton className="h-64 w-full" />
        </LoadingRegion>
      </Container>
    );
  }

  return (
    <>
      <PageTitle title={page.title} />
      <PageBanner
        breadcrumbs={[{ label: 'Home', to: '/home' }, { label: page.title }]}
        title={page.title}
      >
        {/* Date the page text last changed (decided on the server, not on each save). */}
        <p className="mt-5 inline-flex items-center gap-2 rounded-full border border-neutral-200 bg-white px-3.5 py-1.5 text-sm text-neutral-700 shadow-xs">
          <CalendarDays className="size-4 text-accent-700" aria-hidden="true" />
          Last updated:{' '}
          <time dateTime={page.contentUpdatedAt} className="font-semibold text-neutral-900">
            {formatDateLong(page.contentUpdatedAt)}
          </time>
        </p>
      </PageBanner>
      <Container className="max-w-3xl py-12 sm:py-16">
        <FormattedHtml html={page.content} className="text-base text-neutral-700" />
      </Container>
    </>
  );
}
