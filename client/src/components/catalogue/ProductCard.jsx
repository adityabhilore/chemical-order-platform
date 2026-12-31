import { Link } from 'react-router';
import { cn } from '../../lib/cn.js';
import { formatINR } from '../../lib/format.js';
import { Badge } from '../ui/Badge.jsx';
import { ProductImage } from './ProductImage.jsx';

/**
 * One product in a grid. The whole card is a link to the product page.
 * wide: from 640 px the photo is beside the text (see ProductGrid); phones always stack.
 */
export function ProductCard({ product, headingLevel: Heading = 'h3', wide = false }) {
  return (
    <article
      className={cn(
        'group relative flex h-full flex-col overflow-hidden rounded-2xl border border-neutral-200 bg-white shadow-xs transition hover:border-primary-200 hover:shadow-md',
        wide && 'sm:flex-row',
      )}
    >
      <ProductImage
        image={product.image}
        className={cn(
          'border-b border-neutral-100',
          wide && 'sm:w-2/5 sm:max-w-xs sm:shrink-0 sm:border-r sm:border-b-0',
        )}
      />
      <div className={cn('flex min-w-0 flex-1 flex-col gap-2 p-4', wide && 'sm:p-6')}>
        <p className="text-xs font-medium text-neutral-600">{product.category.name}</p>
        <Heading className="text-base leading-snug font-semibold text-neutral-900">
          <Link
            to={`/products/${product.slug}`}
            className="after:absolute after:inset-0 group-hover:text-primary-700 focus-visible:outline-none focus-visible:after:rounded-2xl focus-visible:after:ring-2 focus-visible:after:ring-primary-500"
          >
            {product.name}
          </Link>
        </Heading>
        {(product.casNumber || product.brand) && (
          <p className="text-xs text-neutral-600">
            {product.casNumber && <span className="font-mono">CAS {product.casNumber}</span>}
            {product.casNumber && product.brand && ' · '}
            {product.brand?.name}
          </p>
        )}
        {wide && product.shortDescription && (
          <p className="line-clamp-3 text-sm leading-relaxed text-neutral-600 max-sm:hidden">
            {product.shortDescription}
          </p>
        )}
        {product.grades.length > 0 && (
          <div className="flex flex-wrap gap-1">
            {product.grades.slice(0, 4).map((grade) => (
              <Badge key={grade}>{grade}</Badge>
            ))}
          </div>
        )}
        <div className="mt-auto flex items-end justify-between gap-2 pt-3">
          <CardPrice product={product} />
          {product.inStock && (
            <Badge tone="success" dot>
              In stock
            </Badge>
          )}
        </div>
      </div>
    </article>
  );
}

function CardPrice({ product }) {
  if (product.priceFrom === null) {
    return <p className="text-sm font-semibold text-accent-700">Request a Quote</p>;
  }
  return (
    <p className="text-sm text-neutral-600">
      {product.variantCount > 1 ? 'From ' : ''}
      <span className="text-base font-semibold text-neutral-900 tabular-nums">
        {formatINR(product.priceFrom)}
      </span>{' '}
      / pack
    </p>
  );
}

/** Same shape as a card, shown while products load. */
export function ProductCardSkeleton() {
  return (
    <div className="flex flex-col overflow-hidden rounded-2xl border border-neutral-200 bg-white">
      <div className="aspect-[4/3] animate-pulse bg-neutral-100" />
      <div className="flex flex-col gap-2 p-4">
        <div className="h-3 w-1/3 animate-pulse rounded bg-neutral-200" />
        <div className="h-4 w-3/4 animate-pulse rounded bg-neutral-200" />
        <div className="h-3 w-1/2 animate-pulse rounded bg-neutral-200" />
        <div className="mt-4 h-4 w-2/5 animate-pulse rounded bg-neutral-200" />
      </div>
    </div>
  );
}
