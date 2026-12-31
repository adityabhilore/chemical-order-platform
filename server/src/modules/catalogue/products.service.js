// Admin product management. Everything here is ADMIN-only and may include private
// fields (source type, seller, supplier offers, internal notes). The public catalogue
// (Phase 5) will use its own service that never selects those fields (rule 3).
import { z } from 'zod';
import { ENUM_VALUES } from '@bhilore/shared/constants/catalogue';
import { removeFilesQuietly } from '../../lib/fileStorage.js';
import { paginate } from '../../lib/listQuery.js';
import { prisma } from '../../lib/prisma.js';
import { resolveSlug } from '../../lib/slug.js';
import { AppError } from '../../utils/AppError.js';
import { assertReferences, notFound } from './references.js';

const PRODUCT_REFERENCES = ['categoryId', 'brandId', 'manufacturerId', 'sellerId'];

export const productListQuerySchema = z.object({
  q: z.string().trim().max(100, 'Search text is too long').optional(),
  status: z.enum(ENUM_VALUES.productStatus).optional(),
  categoryId: z.uuid().optional(),
  brandId: z.uuid().optional(),
  sourceType: z.enum(ENUM_VALUES.sourceType).optional(),
  page: z.coerce.number().int().min(1).max(100000).default(1),
  pageSize: z.coerce.number().int().min(1).max(100).default(20),
});

const LIST_INCLUDE = {
  category: { select: { id: true, name: true } },
  brand: { select: { id: true, name: true } },
  images: { orderBy: [{ sortOrder: 'asc' }, { createdAt: 'asc' }], take: 1 },
  variants: { select: { isActive: true, priceStatus: true, price: true } },
};

export const PRODUCT_DETAIL_INCLUDE = {
  category: { select: { id: true, name: true, isActive: true } },
  brand: { select: { id: true, name: true, isActive: true } },
  manufacturer: { select: { id: true, name: true, isActive: true } },
  seller: { select: { id: true, name: true, isActive: true } },
  variants: {
    orderBy: [{ sortOrder: 'asc' }, { createdAt: 'asc' }],
    include: {
      grade: { select: { id: true, name: true, isActive: true } },
      supplierOffers: {
        orderBy: [{ isPreferred: 'desc' }, { createdAt: 'asc' }],
        include: { supplier: { select: { id: true, name: true, isActive: true } } },
      },
      _count: { select: { orderItems: true } },
    },
  },
  images: { orderBy: [{ sortOrder: 'asc' }, { createdAt: 'asc' }] },
  documents: { orderBy: [{ type: 'asc' }, { createdAt: 'asc' }] },
  specifications: { orderBy: { sortOrder: 'asc' } },
  _count: { select: { orderItems: true } },
};

/** Short summary of variants for the list: how many, and the price range. */
function summarise(product) {
  const { variants, images, ...rest } = product;
  const active = variants.filter((variant) => variant.isActive);
  const prices = active
    .filter((variant) => variant.priceStatus === 'CONFIRMED' && variant.price !== null)
    .map((variant) => Number(variant.price));
  return {
    ...rest,
    image: images[0] ?? null,
    variantCount: variants.length,
    activeVariantCount: active.length,
    priceFrom: prices.length ? Math.min(...prices).toFixed(2) : null,
    priceTo: prices.length ? Math.max(...prices).toFixed(2) : null,
    hasQuoteOnlyVariants: active.some((variant) => variant.priceStatus === 'ON_REQUEST'),
  };
}

export async function listProducts({ q, status, categoryId, brandId, sourceType, page, pageSize }) {
  const where = {
    ...(status && { status }),
    ...(brandId && { brandId }),
    ...(sourceType && { sourceType }),
    // A top-level category also shows the products of its sub-categories
    ...(categoryId && { OR: [{ categoryId }, { category: { parentId: categoryId } }] }),
    ...(q && {
      AND: [
        {
          OR: [
            { name: { contains: q, mode: 'insensitive' } },
            { slug: { contains: q, mode: 'insensitive' } },
            { casNumber: { contains: q } },
            { synonyms: { has: q } },
            { variants: { some: { sku: { contains: q, mode: 'insensitive' } } } },
          ],
        },
      ],
    }),
  };
  const result = await paginate(prisma.product, {
    where,
    orderBy: [{ updatedAt: 'desc' }],
    include: LIST_INCLUDE,
    page,
    pageSize,
  });
  return { ...result, items: result.items.map(summarise) };
}

export async function getProduct(id) {
  const product = await prisma.product.findUnique({
    where: { id },
    include: PRODUCT_DETAIL_INCLUDE,
  });
  if (!product) throw notFound('product');
  return product;
}

export async function createProduct(input) {
  const data = { ...input };
  await assertReferences(data, PRODUCT_REFERENCES);
  data.slug = await resolveSlug(prisma.product, { slug: data.slug, name: data.name });
  // New products always start as Draft: they appear publicly only after "Publish"
  const product = await prisma.product.create({ data: { ...data, status: 'DRAFT' } });
  return getProduct(product.id);
}

export async function updateProduct(id, input) {
  const existing = await prisma.product.findUnique({ where: { id } });
  if (!existing) throw notFound('product');

  const data = { ...input };
  await assertReferences(data, PRODUCT_REFERENCES, existing);
  if (data.slug !== undefined) {
    data.slug = await resolveSlug(prisma.product, {
      slug: data.slug,
      name: data.name ?? existing.name,
      excludeId: id,
    });
  }
  await prisma.product.update({ where: { id }, data });
  return getProduct(id);
}

/** What still blocks publishing (decision D-041). Empty list = can publish. */
export async function publishProblems(id) {
  const product = await prisma.product.findUnique({
    where: { id },
    select: {
      category: { select: { isActive: true } },
      _count: { select: { variants: { where: { isActive: true } } } },
    },
  });
  if (!product) throw notFound('product');
  const problems = [];
  if (product._count.variants === 0) {
    problems.push('Add at least one active variant (grade + pack size).');
  }
  if (!product.category.isActive) {
    problems.push('The category is inactive. Activate it or choose another category.');
  }
  return problems;
}

export async function setProductStatus(id, status) {
  const existing = await prisma.product.findUnique({
    where: { id },
    select: { status: true, publishedAt: true },
  });
  if (!existing) throw notFound('product');

  if (status === 'PUBLISHED') {
    const problems = await publishProblems(id);
    if (problems.length) {
      throw new AppError(409, `This product cannot be published yet. ${problems.join(' ')}`, {
        code: 'CANNOT_PUBLISH',
        details: problems.map((message) => ({ field: 'status', message })),
      });
    }
  }

  await prisma.product.update({
    where: { id },
    data: {
      status,
      // First publish date is kept, so "new" products can later be sorted honestly
      ...(status === 'PUBLISHED' && !existing.publishedAt && { publishedAt: new Date() }),
    },
  });
  return getProduct(id);
}

/** Replaces all specification rows at once, in the order given. */
export async function replaceSpecifications(id, items) {
  const exists = await prisma.product.findUnique({ where: { id }, select: { id: true } });
  if (!exists) throw notFound('product');

  await prisma.$transaction([
    prisma.productSpecification.deleteMany({ where: { productId: id } }),
    prisma.productSpecification.createMany({
      data: items.map((item, index) => ({ ...item, productId: id, sortOrder: index })),
    }),
  ]);
  return prisma.productSpecification.findMany({
    where: { productId: id },
    orderBy: { sortOrder: 'asc' },
  });
}

/**
 * Products that appear in order requests are never deleted (old orders must stay
 * readable and linked): Admin archives them instead.
 */
export async function deleteProduct(id) {
  const product = await prisma.product.findUnique({
    where: { id },
    select: {
      images: { select: { publicId: true } },
      documents: { select: { publicId: true } },
      _count: { select: { orderItems: true } },
    },
  });
  if (!product) throw notFound('product');

  const orders = product._count.orderItems;
  if (orders > 0) {
    throw new AppError(
      409,
      `This product is in ${orders} order request line${orders === 1 ? '' : 's'}, so it cannot be deleted. Archive it instead.`,
      { code: 'IN_USE' },
    );
  }

  // Variants, offers, images, documents and specifications are removed with it (cascade)
  await prisma.product.delete({ where: { id } });
  await removeFilesQuietly([
    ...product.images.map(({ publicId }) => ({ publicId, kind: 'image' })),
    ...product.documents.map(({ publicId }) => ({ publicId, kind: 'document' })),
  ]);
}
