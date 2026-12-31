import { useState } from 'react';
import { Lock, Pencil, Plus, Star, Trash2 } from 'lucide-react';
import {
  AVAILABILITY_OPTIONS,
  PACK_UNITS,
  PRICE_STATUSES,
} from '@bhilore/shared/constants/catalogue';
import { supplierOfferSchema, variantSchema } from '@bhilore/shared/schemas/catalogue';
import { ActiveBadge } from '../../../components/admin/ActiveBadge.jsx';
import { FormField } from '../../../components/admin/FormField.jsx';
import { FormModal } from '../../../components/admin/FormModal.jsx';
import { Price } from '../../../components/catalogue/Price.jsx';
import { useConfirm } from '../../../components/feedback/confirm-context.js';
import { useToast } from '../../../components/feedback/toast-context.js';
import { AvailabilityBadge } from '../../../components/status/StatusBadges.jsx';
import { Badge, Button, Card, CardHeader, EmptyState, IconButton } from '../../../components/ui';
import { api } from '../../../lib/apiClient.js';
import { formatDate, formatINR, formatNumber, formatPack } from '../../../lib/format.js';
import { selectOptions } from '../../../lib/forms.js';

const VARIANT_DEFAULTS = {
  gradeId: '',
  packSize: '',
  packUnit: 'KG',
  packagingType: '',
  priceStatus: 'ON_REQUEST',
  price: '',
  minOrderQty: '1',
  orderQtyStep: '1',
  availability: 'ON_REQUEST',
  sku: '',
  isActive: true,
};

const OFFER_DEFAULTS = {
  supplierId: '',
  purchasePrice: '',
  supplierProductCode: '',
  leadTimeDays: '',
  minPurchaseQty: '',
  validUntil: '',
  isPreferred: false,
  notes: '',
};

export function VariantsSection({ product, options, onProductChange }) {
  const toast = useToast();
  const confirm = useConfirm();
  const [variantDialog, setVariantDialog] = useState({ open: false, variant: null });
  const [offerDialog, setOfferDialog] = useState({ open: false, variant: null, offer: null });

  const closeVariant = () => setVariantDialog((current) => ({ ...current, open: false }));
  const closeOffer = () => setOfferDialog((current) => ({ ...current, open: false }));

  async function saveVariant(values) {
    const { variant } = variantDialog;
    const data = variant
      ? await api.patch(`/admin/variants/${variant.id}`, values)
      : await api.post(`/admin/products/${product.id}/variants`, values);
    onProductChange(data.product);
    closeVariant();
    toast.success(variant ? 'Variant saved' : 'Variant added');
  }

  async function deleteVariant(variant) {
    let updated;
    const deleted = await confirm({
      title: 'Delete variant?',
      description: `${variant.sku} and its supplier offers will be deleted. A variant that is in order requests cannot be deleted; deactivate it instead.`,
      confirmLabel: 'Delete',
      tone: 'danger',
      onConfirm: async () => {
        updated = (await api.delete(`/admin/variants/${variant.id}`)).product;
      },
    });
    if (deleted) {
      onProductChange(updated);
      toast.success('Variant deleted');
    }
  }

  async function saveOffer(values) {
    const { variant, offer } = offerDialog;
    const data = offer
      ? await api.patch(`/admin/offers/${offer.id}`, values)
      : await api.post(`/admin/variants/${variant.id}/offers`, values);
    onProductChange(data.product);
    closeOffer();
    toast.success(offer ? 'Supplier offer saved' : 'Supplier offer added');
  }

  async function deleteOffer(offer) {
    let updated;
    const deleted = await confirm({
      title: 'Delete supplier offer?',
      description: `The offer from ${offer.supplier.name} will be deleted.`,
      confirmLabel: 'Delete',
      tone: 'danger',
      onConfirm: async () => {
        updated = (await api.delete(`/admin/offers/${offer.id}`)).product;
      },
    });
    if (deleted) {
      onProductChange(updated);
      toast.success('Supplier offer deleted');
    }
  }

  const editingVariant = variantDialog.variant;
  const editingOffer = offerDialog.offer;

  return (
    <Card as="section" id="variants" className="scroll-mt-20" aria-labelledby="variants-heading">
      <CardHeader
        title={<span id="variants-heading">Variants and prices</span>}
        description="Each variant is a grade and pack size that customers can order."
        actions={
          <Button
            size="sm"
            leftIcon={Plus}
            onClick={() => setVariantDialog({ open: true, variant: null })}
          >
            Add variant
          </Button>
        }
      />

      {product.variants.length === 0 ? (
        <EmptyState
          titleAs="h3"
          title="No variants yet"
          description="Add at least one grade + pack size before publishing this product."
        />
      ) : (
        <ul className="divide-y divide-neutral-200">
          {product.variants.map((variant) => (
            <li key={variant.id} className="px-5 py-5 sm:px-6">
              <div className="flex flex-col gap-3 lg:flex-row lg:items-start lg:justify-between">
                <div className="min-w-0 space-y-2">
                  <div className="flex flex-wrap items-center gap-2">
                    <h3 className="font-mono text-sm font-semibold text-neutral-900">
                      {variant.sku}
                    </h3>
                    {variant.grade && <Badge tone="primary">{variant.grade.name}</Badge>}
                    <ActiveBadge active={variant.isActive} />
                  </div>
                  <p className="text-sm text-neutral-800">
                    {formatPack(variant.packSize, variant.packUnit, variant.packagingType)}
                  </p>
                  <dl className="flex flex-wrap gap-x-6 gap-y-1 text-sm">
                    <div className="flex gap-1.5">
                      <dt className="text-neutral-600">Price:</dt>
                      <dd>
                        <Price priceStatus={variant.priceStatus} price={variant.price} />
                      </dd>
                    </div>
                    <div className="flex gap-1.5">
                      <dt className="text-neutral-600">Order:</dt>
                      <dd>
                        min {formatNumber(variant.minOrderQty)} pack
                        {variant.minOrderQty === 1 ? '' : 's'}
                        {variant.orderQtyStep > 1 && `, in steps of ${variant.orderQtyStep}`}
                      </dd>
                    </div>
                    <div className="flex items-center gap-1.5">
                      <dt className="sr-only">Availability</dt>
                      <dd>
                        <AvailabilityBadge availability={variant.availability} />
                      </dd>
                    </div>
                  </dl>
                </div>
                <div className="flex shrink-0 gap-1">
                  <IconButton
                    icon={Pencil}
                    size="sm"
                    label={`Edit variant ${variant.sku}`}
                    onClick={() => setVariantDialog({ open: true, variant })}
                  />
                  <IconButton
                    icon={Trash2}
                    size="sm"
                    variant="danger"
                    label={`Delete variant ${variant.sku}`}
                    onClick={() => deleteVariant(variant)}
                  />
                </div>
              </div>

              <OffersList
                variant={variant}
                onAdd={() => setOfferDialog({ open: true, variant, offer: null })}
                onEdit={(offer) => setOfferDialog({ open: true, variant, offer })}
                onDelete={deleteOffer}
              />
            </li>
          ))}
        </ul>
      )}

      <FormModal
        open={variantDialog.open}
        onClose={closeVariant}
        title={editingVariant ? `Edit variant ${editingVariant.sku}` : 'Add variant'}
        schema={variantSchema}
        defaults={VARIANT_DEFAULTS}
        record={editingVariant}
        submitLabel={editingVariant ? 'Save variant' : 'Add variant'}
        onSubmit={saveVariant}
      >
        {(form) => <VariantFields form={form} options={options} variant={editingVariant} />}
      </FormModal>

      <FormModal
        open={offerDialog.open}
        onClose={closeOffer}
        title={editingOffer ? `Offer from ${editingOffer.supplier.name}` : 'Add supplier offer'}
        description="Private: purchase prices and terms are never shown to customers."
        schema={supplierOfferSchema}
        defaults={OFFER_DEFAULTS}
        record={editingOffer}
        submitLabel={editingOffer ? 'Save offer' : 'Add offer'}
        onSubmit={saveOffer}
      >
        {(form) => <OfferFields form={form} options={options} offer={editingOffer} />}
      </FormModal>
    </Card>
  );
}

function VariantFields({ form, options, variant }) {
  const { register, formState, watch } = form;
  const field = (name, label, extra = {}) => (
    <FormField
      field={{ name, label, ...extra }}
      register={register}
      errors={formState.errors}
      choices={extra.choices}
    />
  );
  const confirmedPrice = watch('priceStatus') === 'CONFIRMED';

  return (
    <>
      {field('gradeId', 'Grade', {
        type: 'select',
        choices: selectOptions(options?.grades, variant?.gradeId),
      })}
      {field('packagingType', 'Packaging', { placeholder: 'e.g. HDPE bag' })}
      {field('packSize', 'Pack size', {
        required: true,
        placeholder: 'e.g. 25',
        inputMode: 'decimal',
      })}
      {field('packUnit', 'Unit', { type: 'select', required: true, choices: PACK_UNITS })}
      {field('priceStatus', 'Price', { type: 'select', required: true, choices: PRICE_STATUSES })}
      {confirmedPrice ? (
        field('price', 'Price per pack (₹)', {
          required: true,
          placeholder: 'e.g. 1250.00',
          hint: 'Excluding taxes. Only enter a price that is confirmed.',
        })
      ) : (
        <p className="self-end pb-3 text-sm text-neutral-600">
          Customers will see “Request a Quote”.
        </p>
      )}
      {field('minOrderQty', 'Minimum order (packs)', { type: 'number', required: true })}
      {field('orderQtyStep', 'Quantity step (packs)', {
        type: 'number',
        required: true,
        hint: 'e.g. 2 = customers order 2, 4, 6… packs.',
      })}
      {field('availability', 'Availability', {
        type: 'select',
        required: true,
        choices: AVAILABILITY_OPTIONS,
      })}
      {field('sku', 'SKU', { hint: 'Leave empty to make one automatically.' })}
      {field('isActive', 'Active', {
        type: 'checkbox',
        span: 2,
        description: 'Inactive variants cannot be ordered.',
      })}
    </>
  );
}

function OfferFields({ form, options, offer }) {
  const { register, formState } = form;
  const field = (name, label, extra = {}) => (
    <FormField
      field={{ name, label, ...extra }}
      register={register}
      errors={formState.errors}
      choices={extra.choices}
    />
  );
  return (
    <>
      {offer ? (
        <p className="text-sm sm:col-span-2">
          <span className="text-neutral-600">Supplier: </span>
          <span className="font-medium text-neutral-900">{offer.supplier.name}</span>
        </p>
      ) : (
        field('supplierId', 'Supplier', {
          type: 'select',
          required: true,
          span: 2,
          choices: selectOptions(options?.suppliers),
        })
      )}
      {field('purchasePrice', 'Purchase price per pack (₹)', { placeholder: 'e.g. 950.00' })}
      {field('supplierProductCode', 'Supplier product code')}
      {field('leadTimeDays', 'Lead time (days)', { type: 'number' })}
      {field('minPurchaseQty', 'Minimum purchase (packs)', { type: 'number' })}
      {field('validUntil', 'Offer valid until', { type: 'date' })}
      {field('isPreferred', 'Preferred supplier for this variant', {
        type: 'checkbox',
        description: 'Only one offer can be preferred.',
        className: 'self-end pb-2',
      })}
      {field('notes', 'Private notes', { type: 'textarea', span: 2 })}
    </>
  );
}

function OffersList({ variant, onAdd, onEdit, onDelete }) {
  return (
    <div className="mt-4 rounded-xl border border-warning-200 bg-warning-50/40 p-3 sm:p-4">
      <div className="flex flex-wrap items-center justify-between gap-2">
        <h4 className="flex items-center gap-1.5 text-sm font-semibold text-neutral-900">
          <Lock className="size-3.5 text-warning-700" aria-hidden="true" />
          Supplier offers (private)
        </h4>
        <Button size="sm" variant="secondary" leftIcon={Plus} onClick={onAdd}>
          Add offer<span className="sr-only"> for {variant.sku}</span>
        </Button>
      </div>
      {variant.supplierOffers.length === 0 ? (
        <p className="mt-2 text-sm text-neutral-600">No supplier offers recorded.</p>
      ) : (
        <ul className="mt-3 divide-y divide-warning-200">
          {variant.supplierOffers.map((offer) => (
            <li key={offer.id} className="flex flex-wrap items-center justify-between gap-2 py-2">
              <div className="min-w-0 text-sm">
                <p className="flex flex-wrap items-center gap-2 font-medium text-neutral-900">
                  {offer.supplier.name}
                  {offer.isPreferred && (
                    <Badge tone="success" icon={Star}>
                      Preferred
                    </Badge>
                  )}
                </p>
                <p className="text-xs text-neutral-700">
                  {[
                    offer.purchasePrice !== null && `Buy at ${formatINR(offer.purchasePrice)}`,
                    offer.leadTimeDays !== null && `${offer.leadTimeDays} days lead time`,
                    offer.validUntil && `valid until ${formatDate(offer.validUntil)}`,
                  ]
                    .filter(Boolean)
                    .join(' · ') || 'No terms recorded'}
                </p>
              </div>
              <div className="flex gap-1">
                <IconButton
                  icon={Pencil}
                  size="sm"
                  label={`Edit offer from ${offer.supplier.name}`}
                  onClick={() => onEdit(offer)}
                />
                <IconButton
                  icon={Trash2}
                  size="sm"
                  variant="danger"
                  label={`Delete offer from ${offer.supplier.name}`}
                  onClick={() => onDelete(offer)}
                />
              </div>
            </li>
          ))}
        </ul>
      )}
    </div>
  );
}
