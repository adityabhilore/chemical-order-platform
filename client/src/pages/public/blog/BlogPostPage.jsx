// One published article (decision D-064). The text is shown with RichText: simple
// formatting only, no HTML from the database.
import { ArrowLeft, CalendarDays, Newspaper } from 'lucide-react';
import { Link, useParams } from 'react-router';
import { BlogCard } from '../../../components/content/BlogCard.jsx';
import { RichText } from '../../../components/content/RichText.jsx';
import { Container } from '../../../components/layout/Container.jsx';
import { SectionHeading } from '../../../components/storefront/SectionHeading.jsx';
import {
  Breadcrumbs,
  ButtonLink,
  EmptyState,
  ErrorState,
  LoadingRegion,
  Skeleton,
} from '../../../components/ui';
import { useApiQuery } from '../../../hooks/useApiQuery.js';
import { imageUrl } from '../../../lib/cloudinary.js';
import { formatDate } from '../../../lib/format.js';
import { PageTitle } from '../../../site/PageTitle.jsx';

export default function BlogPostPage() {
  const { slug } = useParams();
  const query = useApiQuery(`/blog/${encodeURIComponent(slug)}`);

  if (query.error) {
    const missing = query.error.status === 404;
    return (
      <Container className="py-16">
        <PageTitle title={missing ? 'Article not available' : 'Blog'} />
        <div className="rounded-2xl border border-neutral-200">
          {missing ? (
            <EmptyState
              icon={Newspaper}
              titleAs="h1"
              title="This article is not available"
              description="It may have been removed or renamed."
              action={<ButtonLink to="/blog">See all articles</ButtonLink>}
            />
          ) : (
            <ErrorState titleAs="h1" message={query.error.message} onRetry={query.reload} />
          )}
        </div>
      </Container>
    );
  }

  if (!query.data || query.data.post.slug !== slug) {
    return (
      <Container className="max-w-3xl py-12">
        <LoadingRegion label="Loading article…" className="flex flex-col gap-4">
          <Skeleton className="h-4 w-40" />
          <Skeleton className="h-12 w-4/5" />
          <Skeleton className="aspect-video w-full rounded-2xl" />
          <Skeleton className="h-40 w-full" />
        </LoadingRegion>
      </Container>
    );
  }

  const { post, more } = query.data;

  return (
    <>
      <PageTitle title={post.title} />
      <article>
        <header className="border-b border-neutral-200 bg-neutral-50">
          <Container className="max-w-3xl py-10 sm:py-14">
            <Breadcrumbs
              items={[
                { label: 'Home', to: '/home' },
                { label: 'Blog', to: '/blog' },
                { label: post.title },
              ]}
            />
            <h1 className="mt-6 font-display text-4xl leading-tight font-semibold text-balance text-neutral-950 sm:text-5xl">
              {post.title}
            </h1>
            {post.excerpt && (
              <p className="mt-4 text-lg leading-relaxed text-neutral-600">{post.excerpt}</p>
            )}
            <div className="mt-6 flex flex-wrap items-center gap-x-5 gap-y-2 text-sm text-neutral-600">
              {post.publishedAt && (
                <span className="flex items-center gap-1.5">
                  <CalendarDays className="size-4" aria-hidden="true" />
                  <time dateTime={post.publishedAt}>{formatDate(post.publishedAt)}</time>
                </span>
              )}
              {post.tags.length > 0 && (
                <ul aria-label="Tags" className="flex flex-wrap gap-2">
                  {post.tags.map((tag) => (
                    <li key={tag}>
                      <Link
                        to={`/blog?tag=${encodeURIComponent(tag)}`}
                        className="rounded-full bg-accent-100 px-3 py-1 text-xs font-semibold text-accent-800 hover:bg-accent-200"
                      >
                        #{tag}
                      </Link>
                    </li>
                  ))}
                </ul>
              )}
            </div>
          </Container>
        </header>

        <Container className="max-w-3xl py-10 sm:py-14">
          {post.coverImageUrl && (
            <img
              src={imageUrl(post.coverImageUrl, { width: 1200 })}
              alt={post.coverImageAlt ?? ''}
              className="mb-10 aspect-video w-full rounded-2xl bg-neutral-100 object-cover"
            />
          )}
          <RichText source={post.content} className="text-lg" />
          <p className="mt-12 border-t border-neutral-200 pt-6">
            <Link
              to="/blog"
              className="inline-flex items-center gap-1.5 rounded text-sm font-semibold text-primary-700 hover:underline"
            >
              <ArrowLeft className="size-4" aria-hidden="true" />
              All articles
            </Link>
          </p>
        </Container>
      </article>

      {more.length > 0 && (
        <section
          aria-labelledby="more-title"
          className="border-t border-neutral-200 bg-neutral-50 py-14"
        >
          <Container>
            <SectionHeading id="more-title" eyebrow="Keep reading" title="More articles" />
            <ul className="mt-8 grid gap-6 md:grid-cols-3">
              {more.map((item) => (
                <li key={item.id}>
                  <BlogCard post={item} />
                </li>
              ))}
            </ul>
          </Container>
        </section>
      )}
    </>
  );
}
