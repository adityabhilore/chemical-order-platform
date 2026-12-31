// Admin > Pages & policies (decision D-072): About us, Privacy Policy, Return & Refund
// Policy, Terms and Shipping. Each page is written in the Word-style editor.
import { ExternalLink, FileText, PencilLine } from 'lucide-react';
import {
  Badge,
  ButtonLink,
  Card,
  CardHeader,
  ErrorState,
  LoadingRegion,
  PageHeader,
  Skeleton,
} from '../../../components/ui';
import { useApiQuery } from '../../../hooks/useApiQuery.js';
import { formatDateLong } from '../../../lib/format.js';
import { PageTitle } from '../../../site/PageTitle.jsx';

export function PageStatusBadge({ published }) {
  return published ? (
    <Badge tone="success" dot>
      Published
    </Badge>
  ) : (
    <Badge tone="neutral" dot>
      Unpublished
    </Badge>
  );
}

export default function PagesListPage() {
  const list = useApiQuery('/admin/site/pages');

  return (
    <div className="flex flex-col gap-6">
      <PageTitle title="Pages & policies · Admin" />
      <PageHeader
        title="Pages & policies"
        description="The information pages of your website. Only published pages open on the website and appear in its menu and footer."
        breadcrumbs={[{ label: 'Admin', to: '/admin' }, { label: 'Pages & policies' }]}
      />
      <Card>
        <CardHeader
          title="Information pages"
          description="Ask your adviser for the legal text of your policies: the website does not write it for you."
        />
        {list.error ? (
          <ErrorState message={list.error.message} onRetry={list.reload} />
        ) : !list.data ? (
          <LoadingRegion label="Loading pages…" className="flex flex-col gap-2 p-5">
            {Array.from({ length: 5 }, (_, index) => (
              <Skeleton key={index} className="h-14" />
            ))}
          </LoadingRegion>
        ) : (
          <ul className="divide-y divide-neutral-100">
            {list.data.pages.map((page) => (
              <li
                key={page.key}
                className="flex flex-wrap items-center justify-between gap-3 px-5 py-4 sm:px-6"
              >
                <div className="flex min-w-0 items-center gap-3">
                  <span className="grid size-10 shrink-0 place-items-center rounded-xl bg-primary-50 text-primary-700">
                    <FileText className="size-5" aria-hidden="true" />
                  </span>
                  <div className="min-w-0">
                    <p className="font-medium text-neutral-900">{page.title}</p>
                    <p className="text-sm text-neutral-600">
                      /{page.slug} ·{' '}
                      {page.length
                        ? `Last updated ${formatDateLong(page.contentUpdatedAt)}`
                        : 'No text yet'}
                    </p>
                  </div>
                </div>
                <div className="flex items-center gap-2">
                  <PageStatusBadge published={page.isPublished} />
                  {page.isPublished && (
                    <a
                      href={`/${page.slug}`}
                      target="_blank"
                      rel="noopener noreferrer"
                      title="View on the website"
                      className="grid size-9 place-items-center rounded-lg text-neutral-600 hover:bg-neutral-100 hover:text-neutral-900"
                    >
                      <ExternalLink className="size-4" aria-hidden="true" />
                      <span className="sr-only">View {page.title} on the website (new tab)</span>
                    </a>
                  )}
                  <ButtonLink
                    to={`/admin/pages/${page.slug}`}
                    size="sm"
                    variant="secondary"
                    leftIcon={PencilLine}
                  >
                    Edit<span className="sr-only"> {page.title}</span>
                  </ButtonLink>
                </div>
              </li>
            ))}
          </ul>
        )}
      </Card>
    </div>
  );
}
