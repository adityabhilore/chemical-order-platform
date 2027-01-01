import { FormattedHtml } from '../../../components/content/FormattedHtml.jsx';
import { formattedHtmlToPlain } from '../../../lib/formattedHtml.js';
import { useState } from 'react';
import { PackageSearch, Search, SlidersHorizontal, X } from 'lucide-react';
import { useSearchParams } from 'react-router';
import { CatalogueFilters } from '../../../components/catalogue/CatalogueFilters.jsx';
import { ProductCardSkeleton } from '../../../components/catalogue/ProductCard.jsx';
import { ProductGrid } from '../../../components/catalogue/ProductGrid.jsx';
import { AskForProduct } from '../../../components/storefront/AskForProduct.jsx';
import { Container } from '../../../components/layout/Container.jsx';
import { Drawer } from '../../../components/layout/Drawer.jsx';
import {
  Breadcrumbs,
  Button,
  EmptyState,
  ErrorState,
  IconButton,
  LoadingRegion,
  Pagination,
  SelectField,
  Skeleton,
  TextField,
} from '../../../components/ui';
import { useApiQuery } from '../../../hooks/useApiQuery.js';
import { formatNumber } from '../../../lib/format.js';
import { PageTitle } from '../../../site/PageTitle.jsx';

const PAGE_SIZE = 24;
const FILTER_KEYS = ['q', 'category', 'brand', 'grade', 'availability', 'price', 'sort', 'page'];
const SORT_OPTIONS = [
  { value: 'name', label: 'Name A–Z' },
  { value: 'name-desc', label: 'Name Z–A' },
  { value: 'newest', label: 'Newest first' },
];
const CHIP_LABELS = {
  price: { shown: 'Price shown', quote: 'Request a Quote' },
  availability: { IN_STOCK: 'In stock' },
};

/** Public catalogue: one combined list (rule 1). All choices live in the web address. */
export default function CatalogueListPage() {
  const [params, setParams] = useSearchParams();
  const [filtersOpen, setFiltersOpen] = useState(false);
  const values = Object.fromEntries(FILTER_KEYS.map((key) => [key, params.get(key) ?? '']));

  const apiParams = new URLSearchParams({ pageSize: String(PAGE_SIZE) });
  for (const key of FILTER_KEYS) if (values[key]) apiParams.set(key, values[key]);
  const products = useApiQuery(`/catalogue/products?${apiParams}`);
  const filters = useApiQuery('/catalogue/filters');

  function setValue(key, value) {
    const next = new URLSearchParams(params);
    if (value) next.set(key, value);
    else next.delete(key);
    if (key !== 'page') next.delete('page');
    updateParams(next);
    if (key === 'page') window.scrollTo({ top: 0 });
  }

  function clearAll() {
    const next = new URLSearchParams();
    if (values.sort) next.set('sort', values.sort);
    updateParams(next);
  }

  // flushSync: the clicked radio/select shows its new value at once (no flicker back).
  // preventScrollReset: changing a filter keeps the visitor where they are on the page.
  function updateParams(next) {
    setParams(next, { flushSync: true, preventScrollReset: true });
  }

  const lookup = buildLookup(filters.data);
  const currentCategory = lookup.category[values.category];
  const title = currentCategory?.name ?? (values.q ? `Results for “${values.q}”` : 'All products');
  const chips = ['q', 'category', 'price', 'availability', 'grade', 'brand']
    .filter((key) => values[key])
    .map((key) => ({ key, label: chipLabel(key, values[key], lookup) }));

  const panel = filters.data ? (
    <CatalogueFilters filters={filters.data} values={values} onChange={setValue} idPrefix="side" />
  ) : filters.error ? (
    <p className="text-sm text-neutral-600">Filters could not be loaded.</p>
  ) : (
    <LoadingRegion label="Loading filters…" className="flex flex-col gap-3">
      {Array.from({ length: 6 }, (_, index) => (
        <Skeleton key={index} className="h-5 w-full" />
      ))}
    </LoadingRegion>
  );

  const data = products.data;

  return (
    <>
      <PageTitle title={currentCategory ? currentCategory.name : 'Products'} />
      {currentCategory?.description && (
        <meta name="description" content={formattedHtmlToPlain(currentCategory.description)} />
      )}

      <div className="border-b border-neutral-200 bg-neutral-50">
        <Container className="py-5 sm:py-8">
          <Breadcrumbs
            items={[
              { label: 'Home', to: '/home' },
              { label: 'Products', to: currentCategory ? '/products' : undefined },
              ...(currentCategory?.parent
                ? [
                    {
                      label: currentCategory.parent.name,
                      to: `/products?category=${currentCategory.parent.slug}`,
                    },
                  ]
                : []),
              ...(currentCategory ? [{ label: currentCategory.name }] : []),
            ]}
          />
          <h1 className="mt-2 text-2xl font-semibold wrap-anywhere text-neutral-950 sm:mt-3 sm:text-3xl">
            {title}
          </h1>
          {currentCategory?.description ? (
            <FormattedHtml
              html={currentCategory.description}
              className="mt-2 max-w-3xl text-neutral-700"
            />
          ) : (
            // Phones: hidden, so the products start higher (the search box says the same)
            <p className="mt-2 hidden max-w-2xl text-neutral-600 sm:block">
              Search by product name, CAS number or other name. Prices are per pack; products
              without a confirmed price show “Request a Quote”.
            </p>
          )}
          <SearchForm key={values.q} initial={values.q} onSearch={(q) => setValue('q', q)} />
        </Container>
      </div>

      <Container className="py-5 sm:py-8">
        <div className="flex gap-8">
          <aside aria-label="Filters" className="hidden w-64 shrink-0 lg:block">
            <div className="sticky top-24 max-h-[calc(100dvh-7rem)] overflow-y-auto pr-2">
              {panel}
            </div>
          </aside>

          <section aria-labelledby="results-heading" className="min-w-0 flex-1">
            <h2 id="results-heading" className="sr-only">
              Products
            </h2>
            <div className="flex flex-wrap items-center justify-between gap-3 sm:items-end">
              <p className="text-sm text-neutral-600" aria-live="polite">
                {data ? `${formatNumber(data.total)} product${data.total === 1 ? '' : 's'}` : ' '}
              </p>
              <div className="flex items-end gap-2">
                <Button
                  variant="secondary"
                  size="field"
                  leftIcon={SlidersHorizontal}
                  className="lg:hidden"
                  onClick={() => setFiltersOpen(true)}
                >
                  Filters{chips.length ? ` (${chips.length})` : ''}
                </Button>
                <SelectField
                  label="Sort by"
                  labelClassName="max-sm:sr-only"
                  value={values.sort || 'name'}
                  onChange={(event) =>
                    setValue('sort', event.target.value === 'name' ? '' : event.target.value)
                  }
                  options={SORT_OPTIONS}
                  className="w-40 sm:w-44"
                />
              </div>
            </div>

            {chips.length > 0 && (
              <ul aria-label="Active filters" className="mt-4 flex flex-wrap items-center gap-2">
                {chips.map((chip) => (
                  <li key={chip.key}>
                    <span className="inline-flex items-center gap-1 rounded-full border border-primary-200 bg-primary-50 py-1 pr-1 pl-3 text-sm text-primary-800">
                      {chip.label}
                      <IconButton
                        icon={X}
                        size="sm"
                        label={`Remove filter: ${chip.label}`}
                        className="size-6 rounded-full text-primary-700 hover:bg-primary-100"
                        onClick={() => setValue(chip.key, '')}
                      />
                    </span>
                  </li>
                ))}
                <li>
                  <Button variant="link" onClick={clearAll}>
                    Clear all
                  </Button>
                </li>
              </ul>
            )}

            <div className="mt-4 sm:mt-6">
              {products.error ? (
                <div className="rounded-2xl border border-neutral-200">
                  <ErrorState
                    titleAs="h3"
                    message={products.error.message}
                    onRetry={products.reload}
                  />
                </div>
              ) : products.loading && !data ? (
                <LoadingRegion label="Loading products…">
                  <ul className="grid gap-5 sm:grid-cols-2 xl:grid-cols-3">
                    {Array.from({ length: 6 }, (_, index) => (
                      <li key={index}>
                        <ProductCardSkeleton />
                      </li>
                    ))}
                  </ul>
                </LoadingRegion>
              ) : data.items.length === 0 ? (
                <div className="rounded-2xl border border-neutral-200">
                  <EmptyState
                    icon={PackageSearch}
                    title="No products found"
                    description={
                      values.q
                        ? 'Check the spelling or try the CAS number. We may still be able to get it for you: just ask.'
                        : chips.length
                          ? 'Try another search or remove some filters.'
                          : 'Products will appear here as soon as they are added.'
                    }
                    action={
                      chips.length ? (
                        <div className="flex flex-wrap justify-center gap-3">
                          {values.q && <AskForProduct key={values.q} search={values.q} />}
                          <Button variant="secondary" onClick={clearAll}>
                            Clear all filters
                          </Button>
                        </div>
                      ) : undefined
                    }
                  />
                </div>
              ) : (
                <ProductGrid
                  products={data.items}
                  layout="list"
                  aria-busy={products.loading}
                  className={products.loading ? 'opacity-60' : undefined}
                />
              )}
            </div>

            {data && data.total > data.pageSize && (
              <div className="mt-8">
                <Pagination
                  page={data.page}
                  pageSize={data.pageSize}
                  total={data.total}
                  onPageChange={(page) => setValue('page', page > 1 ? String(page) : '')}
                  disabled={products.loading}
                />
              </div>
            )}
          </section>
        </div>
      </Container>

      <Drawer
        open={filtersOpen}
        onClose={() => setFiltersOpen(false)}
        label="Filters"
        className="bg-white"
      >
        <div className="flex h-full flex-col">
          <div className="flex h-16 shrink-0 items-center justify-between border-b border-neutral-200 px-5">
            <h2 className="text-base font-semibold text-neutral-900">Filters</h2>
            <IconButton icon={X} label="Close filters" onClick={() => setFiltersOpen(false)} />
          </div>
          <div className="flex-1 overflow-y-auto px-5 py-5">
            {filters.data && (
              <CatalogueFilters
                filters={filters.data}
                values={values}
                onChange={setValue}
                idPrefix="drawer"
              />
            )}
          </div>
          <div className="border-t border-neutral-200 p-4">
            <Button fullWidth onClick={() => setFiltersOpen(false)}>
              Show {data ? formatNumber(data.total) : ''} products
            </Button>
          </div>
        </div>
      </Drawer>
    </>
  );
}

function SearchForm({ initial, onSearch }) {
  const [text, setText] = useState(initial);
  return (
    <form
      role="search"
      className="mt-4 flex max-w-2xl items-end gap-2 sm:mt-6 sm:gap-3"
      onSubmit={(event) => {
        event.preventDefault();
        onSearch(text.trim());
      }}
    >
      <TextField
        label="Search products"
        labelClassName="max-sm:sr-only"
        type="search"
        leftIcon={Search}
        placeholder="Name, CAS number or SKU"
        value={text}
        onChange={(event) => setText(event.target.value)}
        className="min-w-0 flex-1"
        autoComplete="off"
        enterKeyHint="search"
      />
      <Button type="submit" size="field">
        Search
      </Button>
    </form>
  );
}

/** slug -> { name, description, parent } for categories, brands and grades. */
function buildLookup(filters) {
  const lookup = { category: {}, brand: {}, grade: {} };
  if (!filters) return lookup;
  for (const top of filters.categories) {
    lookup.category[top.slug] = top;
    for (const child of top.children) lookup.category[child.slug] = { ...child, parent: top };
  }
  for (const brand of filters.brands) lookup.brand[brand.slug] = brand;
  for (const grade of filters.grades) lookup.grade[grade.slug] = grade;
  return lookup;
}

function chipLabel(key, value, lookup) {
  if (key === 'q') return `Search: ${value}`;
  if (CHIP_LABELS[key]) return CHIP_LABELS[key][value] ?? value;
  const name = lookup[key]?.[value]?.name ?? value;
  return key === 'grade' ? `Grade: ${name}` : name;
}
