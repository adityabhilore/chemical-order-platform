// Home page sections filled from the public catalogue API (Phase 5, restyled in Phase 8).
// Nothing is hardcoded (rule 9): a section only appears when the API returns items for it.
import { ArrowUpRight, FlaskConical } from 'lucide-react';
import { Link } from 'react-router';
import { ProductCardSkeleton } from '../../../components/catalogue/ProductCard.jsx';
import { ProductGrid } from '../../../components/catalogue/ProductGrid.jsx';
import { Container } from '../../../components/layout/Container.jsx';
import { SectionHeading } from '../../../components/storefront/SectionHeading.jsx';
import { ErrorState, LoadingRegion, Skeleton } from '../../../components/ui';
import { useApiQuery } from '../../../hooks/useApiQuery.js';
import { cn } from '../../../lib/cn.js';

const MAX_CATEGORIES = 8;
const FEATURED_COUNT = 4;

/** With fewer than 4 categories the tiles get wider (and lower), so the row is always full. */
const CATEGORY_LAYOUTS = {
  1: { grid: null, tile: 'aspect-video sm:aspect-auto sm:h-52' },
  2: { grid: 'grid-cols-2', tile: 'aspect-4/3 sm:aspect-auto sm:h-52' },
  3: { grid: 'grid-cols-2 sm:grid-cols-3', tile: 'aspect-4/3' },
};
const DEFAULT_CATEGORY_LAYOUT = { grid: 'grid-cols-2 lg:grid-cols-4', tile: 'aspect-4/3' };

function CategoryTile({ category, className }) {
  return (
    <Link
      to={`/products?category=${category.slug}`}
      className={cn(
        'group relative block overflow-hidden rounded-2xl bg-primary-800 shadow-sm transition-shadow hover:shadow-lg',
        className,
      )}
    >
      {/* Categories have no photo (owner's choice): a brand-coloured tile with an icon */}
      <div
        aria-hidden="true"
        className="absolute inset-0 grid place-items-center bg-linear-to-br from-primary-700 to-primary-950 transition-transform duration-700 group-hover:scale-105"
      >
        <FlaskConical className="size-12 text-primary-300/60" />
      </div>
      <div
        aria-hidden="true"
        className="absolute inset-0 bg-linear-to-t from-neutral-950/85 via-neutral-950/30 to-transparent"
      />
      <div className="absolute inset-x-0 bottom-0 flex items-end justify-between gap-3 p-4 sm:p-5">
        <span className="min-w-0">
          <span className="block font-display text-base leading-snug font-semibold wrap-anywhere text-white sm:text-xl">
            {category.name}
          </span>
          <span className="mt-1 block text-sm text-neutral-200">
            {category.productCount} product{category.productCount === 1 ? '' : 's'}
          </span>
        </span>
        <span
          aria-hidden="true"
          className="hidden size-9 shrink-0 place-items-center rounded-full bg-white/15 sm:grid text-white backdrop-blur transition-colors group-hover:bg-accent-300 group-hover:text-neutral-950"
        >
          <ArrowUpRight className="size-4" />
        </span>
      </div>
    </Link>
  );
}

/**
 * "Browse by category": main categories that have at least one product and are ticked
 * "Show on home page" in the admin (up to 8, A–Z).
 */
export function CategoriesSection() {
  const { data, error, reload } = useApiQuery('/catalogue/filters');
  const shown = (data?.categories ?? [])
    .filter((category) => category.showOnHome !== false)
    .slice(0, MAX_CATEGORIES);
  const layout = CATEGORY_LAYOUTS[shown.length] ?? DEFAULT_CATEGORY_LAYOUT;

  if (data && shown.length === 0) return null;

  return (
    <section aria-labelledby="categories-title" className="py-12 sm:py-24">
      <Container>
        <SectionHeading
          id="categories-title"
          eyebrow="Our range"
          title="Browse by category"
          linkTo="/products"
          linkLabel="View all products"
        />
        {error && !data ? (
          <ErrorState className="mt-10" onRetry={reload} />
        ) : !data ? (
          <LoadingRegion
            label="Loading categories…"
            className="mt-8 grid grid-cols-2 gap-3 sm:mt-10 sm:gap-5 lg:grid-cols-4"
          >
            {Array.from({ length: 4 }, (_, index) => (
              <Skeleton key={index} className="aspect-4/3 rounded-2xl" />
            ))}
          </LoadingRegion>
        ) : (
          <ul className={cn('mt-8 grid gap-3 sm:mt-10 sm:gap-5', layout.grid)}>
            {shown.map((category) => (
              <li key={category.slug} className="min-w-0">
                <CategoryTile category={category} className={layout.tile} />
              </li>
            ))}
          </ul>
        )}
      </Container>
    </section>
  );
}

/** Products the team marked as featured in the Admin Panel. Hidden when there are none. */
export function FeaturedProductsSection() {
  const { data, error, reload } = useApiQuery(
    `/catalogue/products?featured=true&pageSize=${FEATURED_COUNT}`,
  );

  if (data && data.items.length === 0) return null;

  return (
    <section aria-labelledby="featured-title" className="bg-neutral-50 py-12 sm:py-24">
      <Container>
        <SectionHeading
          id="featured-title"
          eyebrow="Featured"
          title="Featured products"
          linkTo="/products"
          linkLabel="Browse the catalogue"
        />
        {error && !data ? (
          <ErrorState className="mt-10" onRetry={reload} />
        ) : !data ? (
          <LoadingRegion
            label="Loading featured products…"
            className="mt-10 grid gap-5 sm:grid-cols-2 lg:grid-cols-4"
          >
            {Array.from({ length: FEATURED_COUNT }, (_, index) => (
              <ProductCardSkeleton key={index} />
            ))}
          </LoadingRegion>
        ) : (
          <ProductGrid products={data.items} className="mt-8 sm:mt-10" />
        )}
      </Container>
    </section>
  );
}
