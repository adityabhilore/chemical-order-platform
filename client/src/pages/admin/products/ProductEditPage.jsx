import { useState } from 'react';
import { Archive, ExternalLink, EyeOff, Rocket, Trash2 } from 'lucide-react';
import { useNavigate, useParams } from 'react-router';
import { useConfirm } from '../../../components/feedback/confirm-context.js';
import { useToast } from '../../../components/feedback/toast-context.js';
import { ProductStatusBadge } from '../../../components/status/StatusBadges.jsx';
import {
  Alert,
  Button,
  ButtonLink,
  Card,
  ErrorState,
  LoadingRegion,
  PageHeader,
  Skeleton,
} from '../../../components/ui';
import { useApiQuery } from '../../../hooks/useApiQuery.js';
import { api } from '../../../lib/apiClient.js';
import { formatDateTime } from '../../../lib/format.js';
import { DocumentsSection } from './DocumentsSection.jsx';
import { ImagesSection } from './ImagesSection.jsx';
import { ProductDetailsForm } from './ProductDetailsForm.jsx';
import { publishProblems } from './productRules.js';
import { SourceBadge } from './productUi.jsx';
import { SpecificationsSection } from './SpecificationsSection.jsx';
import { VariantsSection } from './VariantsSection.jsx';
import { PageTitle } from '../../../site/PageTitle.jsx';

const BREADCRUMBS = [
  { label: 'Admin', to: '/admin' },
  { label: 'Products', to: '/admin/products' },
];

export default function ProductEditPage() {
  const { id } = useParams();
  const navigate = useNavigate();
  const toast = useToast();
  const confirm = useConfirm();
  const query = useApiQuery(`/admin/products/${id}`);
  const options = useApiQuery('/admin/options');
  const [statusBusy, setStatusBusy] = useState(null);

  const product = query.data?.product;
  const setProduct = (next) => query.setData((data) => ({ ...data, product: next }));

  if (query.error || options.error) {
    const error = query.error ?? options.error;
    const notFound = error.status === 404;
    return (
      <div className="flex flex-col gap-6">
        <PageTitle title={'Product · Admin'} />
        <PageHeader title="Product" breadcrumbs={[...BREADCRUMBS, { label: 'Product' }]} />
        <Card>
          <ErrorState
            titleAs="h2"
            title={notFound ? 'Product not found' : 'Could not load the product'}
            message={notFound ? 'It may have been deleted.' : error.message}
            onRetry={
              notFound
                ? undefined
                : () => {
                    query.reload();
                    options.reload();
                  }
            }
          />
          {notFound && (
            <div className="-mt-8 flex justify-center pb-10">
              <ButtonLink to="/admin/products" variant="secondary">
                Back to products
              </ButtonLink>
            </div>
          )}
        </Card>
      </div>
    );
  }

  // Wait for the dropdown lists too, so selects show the saved values
  if (!product || !options.data) {
    return (
      <LoadingRegion label="Loading product…" className="flex flex-col gap-6">
        <Skeleton className="h-5 w-48" />
        <Skeleton className="h-9 w-80" />
        <Skeleton className="h-72 w-full rounded-2xl" />
        <Skeleton className="h-48 w-full rounded-2xl" />
      </LoadingRegion>
    );
  }

  const problems = publishProblems(product);

  async function changeStatus(status) {
    if (product.status === 'PUBLISHED') {
      const ok = await confirm({
        title: status === 'ARCHIVED' ? 'Archive this product?' : 'Move this product to Draft?',
        description:
          'Customers will no longer see it in the catalogue. Old order requests are not affected.',
        confirmLabel: status === 'ARCHIVED' ? 'Archive' : 'Move to Draft',
      });
      if (!ok) return;
    }
    setStatusBusy(status);
    try {
      const data = await api.post(`/admin/products/${product.id}/status`, { status });
      setProduct(data.product);
      toast.success(
        { PUBLISHED: 'Product published', DRAFT: 'Moved to Draft', ARCHIVED: 'Product archived' }[
          status
        ],
      );
    } catch (error) {
      toast.error(error.message);
    } finally {
      setStatusBusy(null);
    }
  }

  async function deleteProduct() {
    const deleted = await confirm({
      title: 'Delete product?',
      description: `"${product.name}" with its variants, images, documents and specifications will be deleted permanently. Products in order requests cannot be deleted; archive them instead.`,
      confirmLabel: 'Delete product',
      tone: 'danger',
      onConfirm: () => api.delete(`/admin/products/${product.id}`),
    });
    if (deleted) {
      toast.success('Product deleted');
      navigate('/admin/products', { replace: true });
    }
  }

  async function saveDetails(values) {
    const data = await api.patch(`/admin/products/${product.id}`, values);
    setProduct(data.product);
    toast.success('Product details saved');
  }

  const statusButton = (status, label, icon, variant = 'secondary') => (
    <Button
      variant={variant}
      leftIcon={icon}
      loading={statusBusy === status}
      disabled={Boolean(statusBusy) || (status === 'PUBLISHED' && problems.length > 0)}
      onClick={() => changeStatus(status)}
    >
      {label}
    </Button>
  );

  return (
    <div className="flex flex-col gap-6">
      <PageTitle title={`${product.name} · Admin`} />
      <PageHeader
        title={product.name}
        breadcrumbs={[...BREADCRUMBS, { label: product.name }]}
        description={
          <span className="flex flex-wrap items-center gap-2 text-sm">
            <ProductStatusBadge status={product.status} />
            <SourceBadge sourceType={product.sourceType} />
            <span className="text-neutral-600">Last saved {formatDateTime(product.updatedAt)}</span>
          </span>
        }
        actions={
          <>
            {product.status === 'PUBLISHED' && (
              <ButtonLink
                to={`/products/${product.slug}`}
                target="_blank"
                rel="noreferrer"
                variant="secondary"
                leftIcon={ExternalLink}
              >
                View on website
                <span className="sr-only"> (opens in a new tab)</span>
              </ButtonLink>
            )}
            {product.status !== 'PUBLISHED' &&
              statusButton('PUBLISHED', 'Publish', Rocket, 'primary')}
            {product.status !== 'DRAFT' && statusButton('DRAFT', 'Move to Draft', EyeOff)}
            {product.status !== 'ARCHIVED' && statusButton('ARCHIVED', 'Archive', Archive)}
            <Button variant="danger-ghost" leftIcon={Trash2} onClick={deleteProduct}>
              Delete
            </Button>
          </>
        }
      />

      {product.status !== 'PUBLISHED' && problems.length > 0 && (
        <Alert tone="warning" title="Before you can publish">
          <ul className="list-disc space-y-0.5 pl-5">
            {problems.map((problem) => (
              <li key={problem}>{problem}</li>
            ))}
          </ul>
        </Alert>
      )}

      <nav aria-label="Sections of this product" className="flex flex-wrap gap-2">
        {[
          ['details', 'Details'],
          ['variants', `Variants (${product.variants.length})`],
          ['images', `Images (${product.images.length})`],
          ['documents', `Documents (${product.documents.length})`],
          ['specifications', `Specifications (${product.specifications.length})`],
        ].map(([target, label]) => (
          <a
            key={target}
            href={`#${target}`}
            className="rounded-full border border-neutral-200 bg-white px-3 py-1.5 text-sm font-medium text-neutral-700 shadow-xs hover:border-primary-200 hover:text-primary-700"
          >
            {label}
          </a>
        ))}
      </nav>

      <ProductDetailsForm
        key={product.updatedAt}
        product={product}
        options={options.data}
        onSave={saveDetails}
        submitLabel="Save details"
      />
      <VariantsSection product={product} options={options.data} onProductChange={setProduct} />
      <ImagesSection product={product} onProductChange={setProduct} />
      <DocumentsSection product={product} onProductChange={setProduct} />
      <SpecificationsSection
        product={product}
        onSpecificationsChange={(specifications) => setProduct({ ...product, specifications })}
      />
    </div>
  );
}
