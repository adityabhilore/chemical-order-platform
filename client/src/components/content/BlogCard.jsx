import { CalendarDays, Newspaper } from 'lucide-react';
import { Link } from 'react-router';
import { imageUrl } from '../../lib/cloudinary.js';
import { formatDate } from '../../lib/format.js';
import { Skeleton } from '../ui';

/** One article in a list: cover (fixed 16:9, with a fallback), date, title, summary. */
export function BlogCard({ post, headingLevel: Heading = 'h3' }) {
  return (
    <article className="group relative flex h-full flex-col overflow-hidden rounded-2xl border border-neutral-200 bg-white transition-shadow hover:shadow-lg">
      <div className="aspect-video overflow-hidden bg-neutral-100">
        {post.coverImageUrl ? (
          <img
            src={imageUrl(post.coverImageUrl, { width: 720 })}
            alt={post.coverImageAlt ?? ''}
            loading="lazy"
            decoding="async"
            className="size-full object-cover transition-transform duration-500 group-hover:scale-[1.03]"
          />
        ) : (
          <div className="grid size-full place-items-center bg-linear-to-br from-primary-50 via-neutral-50 to-accent-50">
            <Newspaper className="size-10 text-primary-300" aria-hidden="true" />
          </div>
        )}
      </div>
      <div className="flex flex-1 flex-col p-6">
        {post.publishedAt && (
          <p className="flex items-center gap-1.5 text-xs font-medium text-neutral-500">
            <CalendarDays className="size-3.5" aria-hidden="true" />
            <time dateTime={post.publishedAt}>{formatDate(post.publishedAt)}</time>
          </p>
        )}
        <Heading className="mt-3 font-display text-xl leading-snug font-semibold text-neutral-950">
          <Link
            to={`/blog/${post.slug}`}
            className="rounded after:absolute after:inset-0 group-hover:text-primary-700"
          >
            {post.title}
          </Link>
        </Heading>
        {post.excerpt && (
          <p className="mt-3 line-clamp-3 text-sm leading-relaxed text-neutral-600">
            {post.excerpt}
          </p>
        )}
        {post.tags?.length > 0 && (
          <p className="mt-auto pt-5 text-xs font-medium text-accent-700">
            {post.tags.map((tag) => `#${tag}`).join('  ')}
          </p>
        )}
      </div>
    </article>
  );
}

export function BlogCardSkeleton() {
  return (
    <div className="overflow-hidden rounded-2xl border border-neutral-200 bg-white">
      <Skeleton className="aspect-video rounded-none" />
      <div className="space-y-3 p-6">
        <Skeleton className="h-3 w-24" />
        <Skeleton className="h-5 w-4/5" />
        <Skeleton className="h-4 w-full" />
      </div>
    </div>
  );
}
