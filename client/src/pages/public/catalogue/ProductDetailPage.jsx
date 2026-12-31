import { useState } from 'react';
import { Download, FileText, PackageX } from 'lucide-react';
import { useParams } from 'react-router';
import { DOCUMENT_TYPES } from '@bhilore/shared/constants/catalogue';
import { AddToCart } from '../../../components/catalogue/AddToCart.jsx';
import { ProductCard } from '../../../components/catalogue/ProductCard.jsx';
import { ProductImage } from '../../../components/catalogue/ProductImage.jsx';
import { Price } from '../../../components/catalogue/Price.jsx';
import { Container } from '../../../components/layout/Container.jsx';
import { AvailabilityBadge } from '../../../components/status/StatusBadges.jsx';
import {
  Badge,
  Breadcrumbs,
  ButtonLink,
  EmptyState,
  ErrorState,
  LoadingRegion,
  Skeleton,
} from '../../../components/ui';
import { useApiQuery } from '../../../hooks/useApiQuery.js';
import { formatFileSize } from '../../../lib/cloudinary.js';
import { cn } from '../../../lib/cn.js';
import { formatNumber, formatPack, formatINR } from '../../../lib/format.js';
import { PageTitle } from '../../../site/PageTitle.jsx';
import { ProductEnquiryActions } from '../../../components/storefront/ProductEnquiryActions.jsx';

const DOCUMENT_LABELS = Object.fromEntries(DOCUMENT_TYPES.map((item) => [item.value, item.label]));

export default function ProductDetailPage() {
  const { slug } = useParams();
  const query = useApiQuery(`/catalogue/products/${encodeURIComponent(slug)}`);

  if (query.error) {
    const missing = query.error.status === 404;
    return (
      <Container className="py-16">
        <PageTitle title={missing ? 'Product not available' : 'Product'} />
        <div className="rounded-2xl border border-neutral-200">
          {missing ? (
            <EmptyState
              icon={PackageX}
              titleAs="h1"
              title="This product is not available"
              description="It may have been removed or renamed. Browse the catalogue to find what you need."
              action={<ButtonLink to="/products">Browse all products</ButtonLink>}
            />
          ) : (
            <ErrorState titleAs="h1" message={query.error.message} onRetry={query.reload} />
          )}
        </div>
      </Container>
    );
  }

  // While moving to another product (e.g. a related one), show the skeleton, not the old page
  if (!query.data || query.data.product.slug !== slug) {
    return (
      <Container className="py-10">
        <LoadingRegion label="Loading product…" className="grid gap-10 lg:grid-cols-2">
          <Skeleton className="aspect-square w-full rounded-2xl" />
          <div className="flex flex-col gap-4">
            <Skeleton className="h-4 w-40" />
            <Skeleton className="h-9 w-3/4" />
            <Skeleton className="h-4 w-1/2" />
            <Skeleton className="h-24 w-full" />
          </div>
        </LoadingRegion>
      </Container>
    );
  }

  const { product, related } = query.data;
  const { category } = product;
  const prices = product.variants.map((variant) => variant.price).filter((price) => price !== null);
  const facts = [
    ['CAS number', product.casNumber, true],
    ['Formula', product.chemicalFormula, true],
    ['Molecular weight', product.molecularWeight],
    ['Brand', product.brand?.name],
    [
      'Manufacturer',
      product.manufacturer &&
        [product.manufacturer.name, product.manufacturer.country].filter(Boolean).join(', '),
    ],
  ].filter(([, value]) => value);

  return (
    <>
      <PageTitle title={product.metaTitle || product.name} />
      {(product.metaDescription || product.shortDescription) && (
        <meta name="description" content={product.metaDescription || product.shortDescription} />
      )}

      <Container className="py-8 sm:py-10">
        <Breadcrumbs
          items={[
            { label: 'Home', to: '/home' },
            { label: 'Products', to: '/products' },
            ...(category.parent
              ? [{ label: category.parent.name, to: `/products?category=${category.parent.slug}` }]
              : []),
            { label: category.name, to: `/products?category=${category.slug}` },
            { label: product.name },
          ]}
        />

        <div className="mt-6 grid gap-8 lg:grid-cols-[minmax(0,5fr)_minmax(0,7fr)] lg:gap-14">
          <Gallery key={product.id} images={product.images} />

          <div className="min-w-0">
            <p className="text-sm font-medium text-primary-700">{category.name}</p>
            <h1 className="mt-2 font-display text-3xl leading-tight font-semibold text-neutral-950 sm:text-4xl">
              {product.name}
            </h1>
            {product.synonyms.length > 0 && (
              <p className="mt-2 text-sm text-neutral-600">
                Also known as: {product.synonyms.join(', ')}
              </p>
            )}
            {product.shortDescription && (
              <p className="mt-4 text-neutral-700">{product.shortDescription}</p>
            )}

            {facts.length > 0 && (
              <dl className="mt-6 grid gap-x-6 gap-y-3 rounded-2xl border border-neutral-200 bg-neutral-50 p-5 sm:grid-cols-2">
                {facts.map(([label, value, mono]) => (
                  <div key={label}>
                    <dt className="text-xs font-medium text-neutral-600">{label}</dt>
                    <dd className={cn('mt-0.5 text-sm text-neutral-900', mono && 'font-mono')}>
                      {value}
                    </dd>
                  </div>
                ))}
              </dl>
            )}

            <div className="mt-6 rounded-2xl border border-neutral-200 p-5">
              <p className="text-sm text-neutral-600">
                {product.variants.length} pack option{product.variants.length === 1 ? '' : 's'}
              </p>
              <p className="mt-1 text-2xl font-semibold text-neutral-950">
                {prices.length ? (
                  <>
                    <span className="text-base font-normal text-neutral-600">
                      {product.variants.length > 1 ? 'From ' : ''}
                    </span>
                    <span className="tabular-nums">
                      {formatINR(Math.min(...prices.map(Number)))}
                    </span>
                    <span className="text-base font-normal text-neutral-600"> / pack</span>
                  </>
                ) : (
                  <span className="text-accent-700">Request a Quote</span>
                )}
              </p>
              <a
                href="#packs"
                className="mt-3 inline-block text-sm font-semibold text-primary-700 hover:underline"
              >
                Choose a pack size and quantity
              </a>
              <ProductEnquiryActions product={product} />
            </div>
          </div>
        </div>

        <section id="packs" aria-labelledby="packs-heading" className="mt-14 scroll-mt-24">
          <h2 id="packs-heading" className="text-xl font-semibold text-neutral-950">
            Pack sizes and prices
          </h2>
          <VariantCards productName={product.name} variants={product.variants} />
          <VariantTable productName={product.name} variants={product.variants} />
          <p className="mt-3 text-sm text-neutral-600">
            Prices are in ₹ per pack and exclude taxes. Add the packs you need to your cart and send
            an order request: our team confirms availability and the final price before anything is
            final.
          </p>
        </section>

        <div className="mt-14 grid gap-10 lg:grid-cols-3">
          <div className="flex flex-col gap-10 lg:col-span-2">
            {product.description && (
              <TextSection id="description" title="Description" text={product.description} />
            )}
            {product.applications && (
              <TextSection id="applications" title="Applications" text={product.applications} />
            )}
            {product.specifications.length > 0 && (
              <section aria-labelledby="specs-heading">
                <h2 id="specs-heading" className="text-xl font-semibold text-neutral-950">
                  Specifications
                </h2>
                <dl className="mt-4 divide-y divide-neutral-200 rounded-2xl border border-neutral-200">
                  {product.specifications.map((spec) => (
                    <div key={spec.id} className="grid grid-cols-2 gap-4 px-5 py-3 text-sm">
                      <dt className="text-neutral-600">{spec.label}</dt>
                      <dd className="font-medium text-neutral-900">
                        {spec.value}
                        {spec.unit ? ` ${spec.unit}` : ''}
                      </dd>
                    </div>
                  ))}
                </dl>
              </section>
            )}
          </div>

          <section aria-labelledby="docs-heading">
            <h2 id="docs-heading" className="text-xl font-semibold text-neutral-950">
              Documents
            </h2>
            {product.documents.length === 0 ? (
              <p className="mt-4 text-sm text-neutral-600">
                No documents online yet. Safety and technical data sheets are available on request.
              </p>
            ) : (
              <ul className="mt-4 flex flex-col gap-3">
                {product.documents.map((document) => (
                  <li key={document.id}>
                    <a
                      href={document.url}
                      target="_blank"
                      rel="noreferrer"
                      className="flex items-center gap-3 rounded-2xl border border-neutral-200 p-4 hover:border-primary-200 hover:bg-primary-50/40"
                    >
                      <span className="grid size-10 shrink-0 place-items-center rounded-lg bg-danger-50 text-danger-700">
                        <FileText className="size-5" aria-hidden="true" />
                      </span>
                      <span className="min-w-0 flex-1">
                        <span className="block text-sm font-medium text-neutral-900">
                          {document.title}
                        </span>
                        <span className="block text-xs text-neutral-600">
                          {DOCUMENT_LABELS[document.type]} · PDF
                          {document.fileSizeBytes
                            ? `, ${formatFileSize(document.fileSizeBytes)}`
                            : ''}
                        </span>
                      </span>
                      <Download className="size-4 text-neutral-500" aria-hidden="true" />
                      <span className="sr-only">(opens in a new tab)</span>
                    </a>
                  </li>
                ))}
              </ul>
            )}
          </section>
        </div>

        {related.length > 0 && (
          <section aria-labelledby="related-heading" className="mt-16">
            <h2 id="related-heading" className="text-xl font-semibold text-neutral-950">
              More in {category.name}
            </h2>
            <ul className="mt-6 grid gap-5 sm:grid-cols-2 lg:grid-cols-4">
              {related.map((item) => (
                <li key={item.id}>
                  <ProductCard product={item} />
                </li>
              ))}
            </ul>
          </section>
        )}
      </Container>
    </>
  );
}

function Gallery({ images }) {
  const [index, setIndex] = useState(0);
  const current = images[index] ?? null;
  return (
    <div>
      <ProductImage
        image={current}
        width={600}
        ratio="aspect-[4/3]"
        eager
        className="rounded-2xl border border-neutral-200"
      />
      {images.length > 1 && (
        <ul className="mt-3 grid grid-cols-5 gap-2" aria-label="Product photos">
          {images.map((image, position) => (
            <li key={image.id}>
              <button
                type="button"
                aria-label={`Show photo ${position + 1}: ${image.altText}`}
                aria-pressed={position === index}
                onClick={() => setIndex(position)}
                className={cn(
                  'block w-full overflow-hidden rounded-lg border-2',
                  position === index
                    ? 'border-primary-600'
                    : 'border-transparent hover:border-neutral-300',
                )}
              >
                <ProductImage image={{ ...image, altText: '' }} width={96} ratio="aspect-square" />
              </button>
            </li>
          ))}
        </ul>
      )}
    </div>
  );
}

/** Phones and tablets: one card per pack (no sideways scrolling). From 1024 px: the table. */
function VariantCards({ productName, variants }) {
  return (
    <ul className="mt-4 grid gap-3 sm:grid-cols-2 lg:hidden">
      {variants.map((variant) => (
        <li key={variant.id} className="flex flex-col rounded-2xl border border-neutral-200 p-4">
          <div className="flex items-start justify-between gap-3">
            <div className="min-w-0">
              <p className="font-medium text-neutral-900">
                {formatPack(variant.packSize, variant.packUnit, variant.packagingType)}
              </p>
              <p className="font-mono text-xs text-neutral-500">{variant.sku}</p>
            </div>
            {variant.grade && <Badge tone="primary">{variant.grade.name}</Badge>}
          </div>
          <dl className="mt-3 mb-4 grid grid-cols-2 gap-3 text-sm">
            <div className="col-span-2">
              <dt className="text-xs text-neutral-600">Price per pack</dt>
              <dd>
                <Price priceStatus={variant.priceStatus} price={variant.price} showUnit={false} />
              </dd>
            </div>
            <div>
              <dt className="text-xs text-neutral-600">Minimum order</dt>
              <dd className="text-neutral-800">
                <MinimumOrder variant={variant} />
              </dd>
            </div>
            <div>
              <dt className="text-xs text-neutral-600">Availability</dt>
              <dd>
                <AvailabilityBadge availability={variant.availability} wrap />
              </dd>
            </div>
          </dl>
          <div className="mt-auto border-t border-neutral-100 pt-4">
            <AddToCart productName={productName} variant={variant} />
          </div>
        </li>
      ))}
    </ul>
  );
}

function MinimumOrder({ variant }) {
  return (
    <>
      {formatNumber(variant.minOrderQty)} pack{variant.minOrderQty === 1 ? '' : 's'}
      {variant.orderQtyStep > 1 && (
        <span className="block text-xs text-neutral-500">in steps of {variant.orderQtyStep}</span>
      )}
    </>
  );
}

function VariantTable({ productName, variants }) {
  return (
    <div
      role="region"
      aria-label="Pack size table"
      // oxlint-disable-next-line jsx-a11y/no-noninteractive-tabindex
      tabIndex={0}
      className="relative mt-4 hidden overflow-x-auto rounded-2xl border border-neutral-200 lg:block"
    >
      <table className="w-full min-w-[52rem] text-sm">
        <thead className="border-b border-neutral-200 bg-neutral-50 text-left">
          <tr>
            {['Grade', 'Pack', 'Price per pack', 'Minimum order', 'Availability', 'Order'].map(
              (header) => (
                <th
                  key={header}
                  scope="col"
                  className="px-4 py-3 text-xs font-semibold tracking-wide text-neutral-600 uppercase"
                >
                  {header}
                </th>
              ),
            )}
          </tr>
        </thead>
        <tbody className="divide-y divide-neutral-200">
          {variants.map((variant) => (
            <tr key={variant.id}>
              <td className="px-4 py-3">
                {variant.grade ? <Badge tone="primary">{variant.grade.name}</Badge> : '—'}
              </td>
              <td className="px-4 py-3 text-neutral-900">
                {formatPack(variant.packSize, variant.packUnit, variant.packagingType)}
                <span className="block font-mono text-xs text-neutral-500">{variant.sku}</span>
              </td>
              <td className="px-4 py-3">
                <Price priceStatus={variant.priceStatus} price={variant.price} showUnit={false} />
              </td>
              <td className="px-4 py-3 text-neutral-700">
                <MinimumOrder variant={variant} />
              </td>
              <td className="px-4 py-3">
                <AvailabilityBadge availability={variant.availability} />
              </td>
              <td className="px-4 py-3">
                <AddToCart productName={productName} variant={variant} />
              </td>
            </tr>
          ))}
        </tbody>
      </table>
    </div>
  );
}

function TextSection({ id, title, text }) {
  return (
    <section aria-labelledby={`${id}-heading`}>
      <h2 id={`${id}-heading`} className="text-xl font-semibold text-neutral-950">
        {title}
      </h2>
      <p className="mt-4 leading-relaxed whitespace-pre-line text-neutral-700">{text}</p>
    </section>
  );
}
