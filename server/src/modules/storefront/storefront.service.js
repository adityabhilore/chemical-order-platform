// PUBLIC catalogue (no login). Business rule 3: nothing private may leave this file.
//
// How that is guaranteed:
// - Every query uses an explicit `select` ALLOW-LIST below. Fields that are not listed
//   (sourceType, seller, supplierOffers, internalNotes, purchase prices, file ids…) are
//   never read from the database, so they cannot be sent by mistake.
// - Only visible records are returned (decision D-046):
//   product PUBLISHED + its category active (and the parent category, if any) +
//   at least one active variant. Inactive variants and Admin-only documents are left out.
import { cleanRichText } from '../../lib/richText.js';
import { z } from 'zod';
import { ENUM_VALUES } from '@bhilore/shared/constants/catalogue';
import { SLUG_PATTERN } from '@bhilore/shared/schemas/catalogue';
import { prisma } from '../../lib/prisma.js';
import { AppError } from '../../utils/AppError.js';

const ACTIVE_CATEGORY = {
  isActive: true,
  OR: [{ parentId: null }, { parent: { isActive: true } }],
};

/** Products customers may see. */
export const VISIBLE_PRODUCT = {
  status: 'PUBLISHED',
  category: ACTIVE_CATEGORY,
  variants: { some: { isActive: true } },
};

const IMAGE_SELECT = { url: true, altText: true, width: true, height: true };
const IMAGE_ORDER = [{ sortOrder: 'asc' }, { createdAt: 'asc' }];

/** Allow-list for product cards. */
const CARD_SELECT = {
  id: true,
  name: true,
  slug: true,
  casNumber: true,
  chemicalFormula: true,
  shortDescription: true,
  isFeatured: true,
  category: { select: { name: true, slug: true } },
  brand: { select: { name: true, slug: true } },
  images: { select: IMAGE_SELECT, orderBy: IMAGE_ORDER, take: 1 },
  variants: {
    where: { isActive: true },
    select: {
      priceStatus: true,
      price: true,
      availability: true,
      grade: { select: { name: true } },
    },
  },
};

/** Allow-list for the product page. */
const DETAIL_SELECT = {
  id: true,
  name: true,
  slug: true,
  casNumber: true,
  chemicalFormula: true,
  molecularWeight: true,
  synonyms: true,
  shortDescription: true,
  description: true,
  applications: true,
  metaTitle: true,
  metaDescription: true,
  category: {
    select: { name: true, slug: true, parent: { select: { name: true, slug: true } } },
  },
  brand: { select: { name: true, slug: true, logoUrl: true } },
  manufacturer: { select: { name: true, country: true } },
  images: { select: { id: true, ...IMAGE_SELECT }, orderBy: IMAGE_ORDER },
  documents: {
    where: { isPublic: true },
    select: { id: true, type: true, title: true, url: true, fileName: true, fileSizeBytes: true },
    orderBy: [{ type: 'asc' }, { createdAt: 'asc' }],
  },
  specifications: {
    select: { id: true, label: true, value: true, unit: true },
    orderBy: { sortOrder: 'asc' },
  },
  variants: {
    where: { isActive: true },
    select: {
      id: true,
      sku: true,
      grade: { select: { name: true, slug: true } },
      packSize: true,
      packUnit: true,
      packagingType: true,
      priceStatus: true,
      price: true,
      minOrderQty: true,
      orderQtyStep: true,
      availability: true,
    },
    orderBy: [{ sortOrder: 'asc' }, { createdAt: 'asc' }],
  },
};

/** A price is only ever shown when it is confirmed (rule 4). */
const publicPrice = (variant) =>
  variant.priceStatus === 'CONFIRMED' && variant.price !== null ? variant.price : null;

/** Database row -> product card. */
function toCard(product) {
  const { variants, images, ...rest } = product;
  const prices = variants
    .map(publicPrice)
    .filter((price) => price !== null)
    .map(Number);
  return {
    ...rest,
    image: images[0] ?? null,
    variantCount: variants.length,
    priceFrom: prices.length ? Math.min(...prices).toFixed(2) : null,
    hasQuoteOnlyVariants: variants.some((variant) => publicPrice(variant) === null),
    grades: [...new Set(variants.map((variant) => variant.grade?.name).filter(Boolean))],
    inStock: variants.some((variant) => variant.availability === 'IN_STOCK'),
  };
}

const slugParam = z.string().trim().max(120).regex(SLUG_PATTERN).optional();

export const productQuerySchema = z.object({
  q: z.string().trim().max(100, 'Search text is too long').optional(),
  category: slugParam,
  brand: slugParam,
  grade: slugParam,
  availability: z.enum(ENUM_VALUES.availability).optional(),
  price: z.enum(['shown', 'quote']).optional(),
  featured: z.enum(['true']).optional(),
  sort: z.enum(['name', 'name-desc', 'newest']).default('name'),
  page: z.coerce.number().int().min(1).max(10000).default(1),
  pageSize: z.coerce.number().int().min(1).max(48).default(24),
});

const SORTS = {
  name: [{ name: 'asc' }],
  'name-desc': [{ name: 'desc' }],
  newest: [{ publishedAt: { sort: 'desc', nulls: 'last' } }, { name: 'asc' }],
};

/** Ids of products with a synonym containing the text (any letter case). */
async function idsMatchingSynonym(q) {
  const pattern = `%${q.replace(/[\\%_]/g, (char) => `\\${char}`)}%`;
  const rows = await prisma.$queryRaw`
    SELECT id FROM "Product"
    WHERE EXISTS (SELECT 1 FROM unnest(synonyms) AS s WHERE s ILIKE ${pattern})`;
  return rows.map((row) => row.id);
}

export async function listProducts(query) {
  const { q, category, brand, grade, availability, price, featured, sort, page, pageSize } = query;
  const activeVariant = (extra) => ({ variants: { some: { isActive: true, ...extra } } });

  const filters = [VISIBLE_PRODUCT];
  if (category)
    filters.push({ category: { OR: [{ slug: category }, { parent: { slug: category } }] } });
  if (brand) filters.push({ brand: { slug: brand } });
  if (grade) filters.push(activeVariant({ grade: { slug: grade } }));
  if (availability) filters.push(activeVariant({ availability }));
  if (price === 'shown') filters.push(activeVariant({ priceStatus: 'CONFIRMED' }));
  if (price === 'quote') filters.push(activeVariant({ priceStatus: 'ON_REQUEST' }));
  if (featured) filters.push({ isFeatured: true });
  if (q) {
    filters.push({
      OR: [
        { name: { contains: q, mode: 'insensitive' } },
        { casNumber: { contains: q } },
        { chemicalFormula: { contains: q, mode: 'insensitive' } },
        { id: { in: await idsMatchingSynonym(q) } },
        activeVariant({ sku: { contains: q, mode: 'insensitive' } }),
      ],
    });
  }

  const where = { AND: filters };
  const [total, rows] = await Promise.all([
    prisma.product.count({ where }),
    prisma.product.findMany({
      where,
      select: CARD_SELECT,
      orderBy: SORTS[sort],
      skip: (page - 1) * pageSize,
      take: pageSize,
    }),
  ]);
  return {
    items: rows.map(toCard),
    total,
    page,
    pageSize,
    totalPages: Math.max(1, Math.ceil(total / pageSize)),
  };
}

export async function getProduct(slug) {
  const product = await prisma.product.findFirst({
    where: { slug, ...VISIBLE_PRODUCT },
    select: DETAIL_SELECT,
  });
  if (!product) {
    throw new AppError(404, 'This product is not available.', { code: 'NOT_FOUND' });
  }

  const related = await prisma.product.findMany({
    where: {
      AND: [
        VISIBLE_PRODUCT,
        { NOT: { id: product.id } },
        { category: { slug: product.category.slug } },
      ],
    },
    select: CARD_SELECT,
    orderBy: { name: 'asc' },
    take: 4,
  });

  return {
    product: {
      ...product,
      variants: product.variants.map((variant) => ({ ...variant, price: publicPrice(variant) })),
    },
    related: related.map(toCard),
  };
}

/**
 * Filter choices with how many visible products each has. Only choices that lead to at
 * least one product are returned (no dead ends). Categories come as a two-level tree.
 */
export async function getFilters() {
  const visibleIn = { where: VISIBLE_PRODUCT };
  const [categories, brands, grades] = await Promise.all([
    prisma.category.findMany({
      where: ACTIVE_CATEGORY,
      select: {
        id: true,
        name: true,
        slug: true,
        parentId: true,
        description: true,
        showOnHome: true,
        _count: { select: { products: visibleIn } },
      },
      orderBy: { name: 'asc' },
    }),
    prisma.brand.findMany({
      where: { products: { some: VISIBLE_PRODUCT } },
      select: { name: true, slug: true, _count: { select: { products: visibleIn } } },
      orderBy: { name: 'asc' },
    }),
    prisma.grade.findMany({
      where: { isActive: true, variants: { some: { isActive: true, product: VISIBLE_PRODUCT } } },
      select: { name: true, slug: true },
      orderBy: [{ sortOrder: 'asc' }, { name: 'asc' }],
    }),
  ]);

  // No category images (owner's choice); the description is cleaned formatted text
  const node = ({ name, slug, description }, productCount) => ({
    name,
    slug,
    description: cleanRichText(description),
    productCount,
  });
  const tree = categories
    .filter((category) => !category.parentId)
    .map((top) => {
      const children = categories
        .filter((child) => child.parentId === top.id && child._count.products > 0)
        .map((child) => node(child, child._count.products));
      const total =
        top._count.products + children.reduce((sum, child) => sum + child.productCount, 0);
      // Only main categories have a home-page tile; the admin chooses which (showOnHome)
      return { ...node(top, total), showOnHome: top.showOnHome, children };
    })
    .filter((top) => top.productCount > 0);

  return {
    categories: tree,
    brands: brands.map(({ name, slug, _count }) => ({ name, slug, productCount: _count.products })),
    grades,
  };
}
