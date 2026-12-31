// Variants (grade + pack size, decision D-012) and their PRIVATE supplier offers.
// Every change returns the full product, so the admin page can refresh in one step.
import { variantRuleIssues } from '@bhilore/shared/schemas/catalogue';
import { prisma } from '../../lib/prisma.js';
import { AppError } from '../../utils/AppError.js';
import { getProduct } from './products.service.js';
import { assertReferences, fieldError, notFound } from './references.js';

const skuPart = (text) =>
  String(text)
    .toUpperCase()
    .replace(/[^A-Z0-9]+/g, '-')
    .replace(/^-+|-+$/g, '');

/**
 * SKU typed by Admin is kept (must be unique). When left empty it is made from the
 * product, grade and pack, e.g. SODIUM-HYDROXIDE-LR-25KG (decision D-042).
 */
async function resolveSku({ sku, productSlug, gradeId, packSize, packUnit, excludeId }) {
  const notSelf = excludeId ? { NOT: { id: excludeId } } : {};
  if (sku) {
    const taken = await prisma.productVariant.findFirst({
      where: { sku, ...notSelf },
      select: { id: true },
    });
    if (taken)
      throw fieldError('sku', 'This SKU is already used by another variant', 409, 'DUPLICATE');
    return sku;
  }

  const grade = gradeId
    ? await prisma.grade.findUnique({ where: { id: gradeId }, select: { name: true } })
    : null;
  const base = [
    skuPart(productSlug).slice(0, 20).replace(/-+$/, ''),
    grade && skuPart(grade.name).slice(0, 8),
    `${Number(packSize)}${packUnit}`,
  ]
    .filter(Boolean)
    .join('-');

  const rows = await prisma.productVariant.findMany({
    where: { sku: { startsWith: base }, ...notSelf },
    select: { sku: true },
  });
  const taken = new Set(rows.map((row) => row.sku));
  if (!taken.has(base)) return base;
  for (let number = 2; ; number += 1) {
    if (!taken.has(`${base}-${number}`)) return `${base}-${number}`;
  }
}

function throwRuleIssues(issues) {
  if (issues.length) {
    throw new AppError(400, 'Some fields are invalid.', {
      code: 'VALIDATION_ERROR',
      details: issues,
    });
  }
}

/** A published product must keep at least one active variant (decision D-041). */
async function assertNotLastActiveVariant(variant, product) {
  if (product.status !== 'PUBLISHED' || !variant.isActive) return;
  const othersActive = await prisma.productVariant.count({
    where: { productId: product.id, isActive: true, NOT: { id: variant.id } },
  });
  if (othersActive === 0) {
    throw new AppError(
      409,
      'A published product needs at least one active variant. Add another variant first, or move the product back to Draft.',
      { code: 'LAST_ACTIVE_VARIANT' },
    );
  }
}

export async function createVariant(productId, input) {
  const product = await prisma.product.findUnique({
    where: { id: productId },
    select: { id: true, slug: true, _count: { select: { variants: true } } },
  });
  if (!product) throw notFound('product');

  const data = { ...input };
  await assertReferences(data, ['gradeId']);
  if (data.priceStatus === 'ON_REQUEST') data.price = null; // "Request a Quote" has no price
  if (data.price) data.priceUpdatedAt = new Date();
  data.sku = await resolveSku({ ...data, productSlug: product.slug });
  data.sortOrder ??= product._count.variants;

  await prisma.productVariant.create({ data: { ...data, productId } });
  return getProduct(productId);
}

export async function updateVariant(id, input) {
  const existing = await prisma.productVariant.findUnique({
    where: { id },
    include: { product: { select: { id: true, slug: true, status: true } } },
  });
  if (!existing) throw notFound('variant');

  const data = { ...input };
  const final = {
    priceStatus: data.priceStatus ?? existing.priceStatus,
    price: data.price !== undefined ? data.price : (existing.price?.toString() ?? null),
    minOrderQty: data.minOrderQty ?? existing.minOrderQty,
    orderQtyStep: data.orderQtyStep ?? existing.orderQtyStep,
  };
  throwRuleIssues(variantRuleIssues(final));

  if (final.priceStatus === 'ON_REQUEST') {
    final.price = null;
    data.price = null;
  }
  const oldPrice = existing.price === null ? null : Number(existing.price);
  const newPrice = final.price === null ? null : Number(final.price);
  if (oldPrice !== newPrice) data.priceUpdatedAt = new Date();

  if (data.isActive === false) await assertNotLastActiveVariant(existing, existing.product);
  await assertReferences(data, ['gradeId'], existing);

  if (data.sku !== undefined) {
    data.sku = await resolveSku({
      sku: data.sku,
      productSlug: existing.product.slug,
      gradeId: data.gradeId !== undefined ? data.gradeId : existing.gradeId,
      packSize: data.packSize ?? existing.packSize,
      packUnit: data.packUnit ?? existing.packUnit,
      excludeId: id,
    });
  }

  await prisma.productVariant.update({ where: { id }, data });
  return getProduct(existing.product.id);
}

export async function deleteVariant(id) {
  const variant = await prisma.productVariant.findUnique({
    where: { id },
    include: {
      product: { select: { id: true, status: true } },
      _count: { select: { orderItems: true } },
    },
  });
  if (!variant) throw notFound('variant');

  const orders = variant._count.orderItems;
  if (orders > 0) {
    throw new AppError(
      409,
      `This variant is in ${orders} order request line${orders === 1 ? '' : 's'}, so it cannot be deleted. Deactivate it instead.`,
      { code: 'IN_USE' },
    );
  }
  await assertNotLastActiveVariant(variant, variant.product);
  await prisma.productVariant.delete({ where: { id } }); // its supplier offers go with it
  return getProduct(variant.product.id);
}

// ---------------------------------------------------------------------
// Supplier offers [PRIVATE]: purchase price, lead time, terms (rule 3)
// ---------------------------------------------------------------------

const toDate = (value) => (value ? new Date(`${value}T00:00:00.000Z`) : value);

/** Only one preferred supplier per variant: choosing one un-marks the others. */
function unmarkOtherPreferred(variantId, exceptOfferId) {
  return prisma.supplierOffer.updateMany({
    where: { variantId, isPreferred: true, ...(exceptOfferId && { NOT: { id: exceptOfferId } }) },
    data: { isPreferred: false },
  });
}

export async function createSupplierOffer(variantId, input) {
  const variant = await prisma.productVariant.findUnique({
    where: { id: variantId },
    select: { productId: true },
  });
  if (!variant) throw notFound('variant');

  await assertReferences(input, ['supplierId']);
  const duplicate = await prisma.supplierOffer.findUnique({
    where: { variantId_supplierId: { variantId, supplierId: input.supplierId } },
    select: { id: true },
  });
  if (duplicate) {
    throw fieldError(
      'supplierId',
      'This supplier already has an offer for this variant. Edit that offer instead',
      409,
      'DUPLICATE',
    );
  }

  const data = { ...input, variantId, validUntil: toDate(input.validUntil) };
  await prisma.$transaction(async (tx) => {
    if (data.isPreferred) {
      await tx.supplierOffer.updateMany({
        where: { variantId, isPreferred: true },
        data: { isPreferred: false },
      });
    }
    await tx.supplierOffer.create({ data });
  });
  return getProduct(variant.productId);
}

export async function updateSupplierOffer(id, input) {
  const offer = await prisma.supplierOffer.findUnique({
    where: { id },
    select: { variantId: true, variant: { select: { productId: true } } },
  });
  if (!offer) throw notFound('supplier offer');

  const data = { ...input };
  if (data.validUntil !== undefined) data.validUntil = toDate(data.validUntil);
  await prisma.$transaction([
    ...(data.isPreferred ? [unmarkOtherPreferred(offer.variantId, id)] : []),
    prisma.supplierOffer.update({ where: { id }, data }),
  ]);
  return getProduct(offer.variant.productId);
}

export async function deleteSupplierOffer(id) {
  const offer = await prisma.supplierOffer.findUnique({
    where: { id },
    select: { variant: { select: { productId: true } } },
  });
  if (!offer) throw notFound('supplier offer');
  await prisma.supplierOffer.delete({ where: { id } });
  return getProduct(offer.variant.productId);
}
