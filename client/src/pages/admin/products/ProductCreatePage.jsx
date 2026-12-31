import { useNavigate } from 'react-router';
import { useToast } from '../../../components/feedback/toast-context.js';
import { FolderTree } from 'lucide-react';
import {
  ButtonLink,
  Card,
  EmptyState,
  ErrorState,
  LoadingRegion,
  PageHeader,
  Skeleton,
} from '../../../components/ui';
import { useApiQuery } from '../../../hooks/useApiQuery.js';
import { api } from '../../../lib/apiClient.js';
import { ProductDetailsForm } from './ProductDetailsForm.jsx';
import { PageTitle } from '../../../site/PageTitle.jsx';

export default function ProductCreatePage() {
  const navigate = useNavigate();
  const toast = useToast();
  const options = useApiQuery('/admin/options');

  async function save(values) {
    const { product } = await api.post('/admin/products', values);
    toast.success('Product saved as a draft. Now add its variants.');
    navigate(`/admin/products/${product.id}`, { replace: true });
  }

  return (
    <div className="flex flex-col gap-6">
      <PageTitle title={'Add product · Admin'} />
      <PageHeader
        title="Add product"
        description="Saved as a draft. Customers see it only after you add a variant and publish it."
        breadcrumbs={[
          { label: 'Admin', to: '/admin' },
          { label: 'Products', to: '/admin/products' },
          { label: 'Add product' },
        ]}
      />
      {options.error ? (
        <ErrorState message={options.error.message} onRetry={options.reload} />
      ) : !options.data ? (
        <LoadingRegion label="Loading form…" className="flex flex-col gap-4">
          <Skeleton className="h-12 w-full" />
          <Skeleton className="h-64 w-full" />
        </LoadingRegion>
      ) : options.data.categories.some((category) => category.isActive) ? (
        <ProductDetailsForm options={options.data} onSave={save} submitLabel="Save draft" />
      ) : (
        <Card>
          <EmptyState
            icon={FolderTree}
            titleAs="h2"
            title="Add a category first"
            description="Every product needs an active category."
            action={<ButtonLink to="/admin/categories">Go to categories</ButtonLink>}
          />
        </Card>
      )}
    </div>
  );
}
