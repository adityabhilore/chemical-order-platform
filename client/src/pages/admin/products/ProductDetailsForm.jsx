import { zodResolver } from '@hookform/resolvers/zod';
import { Lock, Save } from 'lucide-react';
import { useForm } from 'react-hook-form';
import { PRODUCT_SOURCE_TYPES } from '@bhilore/shared/constants/catalogue';
import { productSchema } from '@bhilore/shared/schemas/catalogue';
import { FormField } from '../../../components/admin/FormField.jsx';
import { useToast } from '../../../components/feedback/toast-context.js';
import { Alert, Button, Card } from '../../../components/ui';
import { categoryOptions, selectOptions, showSaveError, toFormValues } from '../../../lib/forms.js';

const PRODUCT_DEFAULTS = {
  name: '',
  slug: '',
  categoryId: '',
  brandId: '',
  manufacturerId: '',
  isFeatured: false,
  sourceType: '',
  sellerId: '',
  internalNotes: '',
  casNumber: '',
  chemicalFormula: '',
  molecularWeight: '',
  synonyms: '',
  shortDescription: '',
  description: '',
  applications: '',
  metaTitle: '',
  metaDescription: '',
};

function Group({ title, description, icon: Icon, children }) {
  return (
    <fieldset className="grid gap-4 border-t border-neutral-200 px-5 py-6 first:border-t-0 sm:grid-cols-2 sm:px-6">
      <legend className="sr-only">{title}</legend>
      <div className="sm:col-span-2">
        <p
          aria-hidden="true"
          className="flex items-center gap-2 text-base font-semibold text-neutral-900"
        >
          {Icon && <Icon className="size-4 text-warning-700" />}
          {title}
        </p>
        {description && <p className="mt-0.5 text-sm text-neutral-600">{description}</p>}
      </div>
      {children}
    </fieldset>
  );
}

/**
 * Product details (create and edit). `onSave(values)` sends them to the API and may throw;
 * errors are shown next to the fields. Re-mount it (key) to load fresh values.
 */
export function ProductDetailsForm({ product, options, onSave, submitLabel }) {
  const toast = useToast();
  const {
    register,
    handleSubmit,
    setError,
    formState: { errors, isSubmitting, isDirty },
  } = useForm({
    resolver: zodResolver(productSchema),
    defaultValues: toFormValues(product, PRODUCT_DEFAULTS),
  });

  async function onSubmit(values) {
    try {
      await onSave(values);
    } catch (error) {
      showSaveError(error, { setError, fields: Object.keys(PRODUCT_DEFAULTS), toast });
    }
  }

  const field = (name, label, extra = {}) => (
    <FormField
      field={{ name, label, ...extra }}
      register={register}
      errors={errors}
      choices={extra.choices}
    />
  );

  return (
    <Card
      as="form"
      id="details"
      className="scroll-mt-20"
      noValidate
      onSubmit={handleSubmit(onSubmit)}
      aria-label="Product details"
    >
      <Group title="Basics" description="What customers see first.">
        {field('name', 'Product name', {
          required: true,
          span: 2,
          placeholder: 'e.g. Sodium Hydroxide',
        })}
        {field('slug', 'Web address (slug)', {
          hint: 'Leave empty to make it from the name. Changing it later breaks old links.',
        })}
        {field('categoryId', 'Category', {
          type: 'select',
          required: true,
          choices: categoryOptions(options?.categories, product?.categoryId),
        })}
        {field('brandId', 'Brand', {
          type: 'select',
          choices: selectOptions(options?.brands, product?.brandId),
        })}
        {field('manufacturerId', 'Manufacturer', {
          type: 'select',
          choices: selectOptions(options?.manufacturers, product?.manufacturerId),
        })}
        {field('isFeatured', 'Featured product', {
          type: 'checkbox',
          span: 2,
          description: 'Can be highlighted on the home page.',
        })}
      </Group>

      <Group
        title="Private sourcing"
        icon={Lock}
        description="Admin only. Never shown to customers or sent by the public website."
      >
        {field('sourceType', 'Source', {
          type: 'select',
          required: true,
          choices: PRODUCT_SOURCE_TYPES,
          hint: 'Who supplies this product.',
        })}
        {field('sellerId', 'Seller (fulfils the order)', {
          type: 'select',
          choices: selectOptions(options?.sellers, product?.sellerId),
        })}
        {field('internalNotes', 'Internal notes', { type: 'textarea', span: 2 })}
      </Group>

      <Group title="Chemical identity">
        <Alert tone="warning" className="sm:col-span-2">
          Only enter data from a verified source, such as the manufacturer&apos;s SDS or COA. Leave
          a field empty if you are not sure.
        </Alert>
        {field('casNumber', 'CAS number', {
          placeholder: 'e.g. 1310-73-2',
          hint: 'The check digit is verified.',
        })}
        {field('chemicalFormula', 'Chemical formula', { placeholder: 'e.g. NaOH' })}
        {field('molecularWeight', 'Molecular weight', { placeholder: 'e.g. 40.00 g/mol' })}
        {field('synonyms', 'Other names (synonyms)', {
          type: 'textarea',
          rows: 3,
          hint: 'One per line. Customers can search by these.',
        })}
      </Group>

      <Group title="Descriptions">
        {field('shortDescription', 'Short description', {
          type: 'textarea',
          rows: 2,
          span: 2,
          hint: 'One or two sentences for product lists (max 300 characters).',
        })}
        {field('description', 'Full description', { type: 'textarea', rows: 6, span: 2 })}
        {field('applications', 'Applications', { type: 'textarea', rows: 3, span: 2 })}
      </Group>

      <Group title="Search engines" description="Optional. Used for Google results.">
        {field('metaTitle', 'Page title', { hint: 'Up to 70 characters.' })}
        {field('metaDescription', 'Page description', { hint: 'Up to 170 characters.' })}
      </Group>

      <div className="flex flex-wrap items-center justify-end gap-3 rounded-b-2xl border-t border-neutral-200 bg-neutral-25 px-5 py-4 sm:px-6">
        {product && isDirty && (
          <p className="text-sm text-neutral-600">You have unsaved changes.</p>
        )}
        <Button type="submit" leftIcon={Save} loading={isSubmitting}>
          {submitLabel}
        </Button>
      </div>
    </Card>
  );
}
