import { Link } from 'react-router';
import { formatINR } from '../../lib/format.js';
import { Badge } from '../ui/Badge.jsx';
import { ProductImage } from './ProductImage.jsx';

/** One product in a grid. The whole card is a link to the product page. */
export function ProductCard({ product, headingLevel: Heading = 'h3' }) {
  return (
    <article className="group relative flex h-full flex-col overflow-hidden rounded-2xl border border-neutral-200 bg-white shadow-xs transition hover:border-primary-200 hover:shadow-md">
      <ProductImage image={product.image} className="border-b border-neutral-100" />
      <div className="flex flex-1 flex-col gap-2 p-4">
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
