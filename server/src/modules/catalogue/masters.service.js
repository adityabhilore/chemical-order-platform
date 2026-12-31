// Categories, brands, manufacturers, grades, suppliers and sellers ("masters").
// They all work the same way, so one configurable service handles them all:
// list (search, active filter, pages), get, create, edit, delete, and a logo for brands.
// Categories have no image (owner's choice, 19-12-2026) and a formatted description.
//
// Delete rule (DATABASE.md §5): a master that is still used cannot be deleted. The
// answer explains where it is used and suggests deactivating it instead (an inactive
// master stays on old records but cannot be chosen for new ones).
import {
  brandSchema,
  categorySchema,
  gradeSchema,
  manufacturerSchema,
  sellerSchema,
  supplierSchema,
} from '@bhilore/shared/schemas/catalogue';
import { removeFilesQuietly, storeFile } from '../../lib/fileStorage.js';
import { activeFilter, paginate } from '../../lib/listQuery.js';
import { prisma } from '../../lib/prisma.js';
import { cleanRichText } from '../../lib/richText.js';
import { resolveSlug } from '../../lib/slug.js';
import { AppError } from '../../utils/AppError.js';
import { assertReferences, fieldError, notFound } from './references.js';

const plural = (count, noun, nounPlural = `${noun}s`) =>
  `${count} ${count === 1 ? noun : nounPlural}`;

/** Category tree rules: two levels at most (decision D-040). */
async function validateCategoryParent(data, existing) {
  if (data.parentId === undefined || data.parentId === null) return;
  if (existing && data.parentId === existing.id) {
    throw fieldError('parentId', 'A category cannot be its own parent');
  }
  const parent = await prisma.category.findUnique({
    where: { id: data.parentId },
    select: { parentId: true },
  });
  if (parent?.parentId) {
    throw fieldError('parentId', 'Choose a top-level category. Only two levels are allowed');
  }
  if (existing) {
    const children = await prisma.category.count({ where: { parentId: existing.id } });
    if (children > 0) {
      throw fieldError('parentId', 'This category has sub-categories, so it must stay top-level');
    }
  }
}

export const MASTERS = {
  categories: {
    model: 'category',
    label: 'category',
    schema: categorySchema,
    hasSlug: true,
    search: ['name', 'slug'],
    orderBy: [{ name: 'asc' }], // A–Z (the form has no sort order any more)
    include: {
      parent: { select: { id: true, name: true } },
      _count: { select: { products: true, children: true } },
    },
    references: ['parentId'],
    usage: (count) => [
      [count.products, 'product'],
      [count.children, 'sub-category', 'sub-categories'],
    ],
    validate: validateCategoryParent,
    // Formatted text from the admin editor: only safe formatting is kept
    clean: (data) => {
      if (data.description !== undefined) data.description = cleanRichText(data.description);
    },
  },
  brands: {
    model: 'brand',
    label: 'brand',
    schema: brandSchema,
    hasSlug: true,
    search: ['name', 'slug'],
    orderBy: [{ name: 'asc' }],
    include: {
      manufacturer: { select: { id: true, name: true } },
      _count: { select: { products: true } },
    },
    references: ['manufacturerId'],
    usage: (count) => [[count.products, 'product']],
    media: { route: 'logo', urlField: 'logoUrl', idField: 'logoPublicId', folder: 'brands' },
  },
  manufacturers: {
    model: 'manufacturer',
    label: 'manufacturer',
    schema: manufacturerSchema,
    hasSlug: true,
    search: ['name', 'slug', 'country'],
    orderBy: [{ name: 'asc' }],
    include: { _count: { select: { products: true, brands: true } } },
    references: [],
    usage: (count) => [
      [count.products, 'product'],
      [count.brands, 'brand'],
    ],
  },
  grades: {
    model: 'grade',
    label: 'grade',
    schema: gradeSchema,
    hasSlug: true,
    search: ['name', 'slug'],
    orderBy: [{ sortOrder: 'asc' }, { name: 'asc' }],
    include: { _count: { select: { variants: true } } },
    references: [],
    usage: (count) => [[count.variants, 'product variant']],
  },
  suppliers: {
    model: 'supplier',
    label: 'supplier',
    schema: supplierSchema,
    hasSlug: false,
    search: ['name', 'contactPerson', 'email', 'city', 'gstin'],
    orderBy: [{ name: 'asc' }],
    include: { _count: { select: { offers: true } } },
    references: [],
    usage: (count) => [[count.offers, 'supplier offer']],
  },
  sellers: {
    model: 'seller',
    label: 'seller',
    schema: sellerSchema,
    hasSlug: false,
    search: ['name', 'legalName', 'email', 'city', 'gstin'],
    orderBy: [{ name: 'asc' }],
    include: { _count: { select: { products: true, orderItems: true } } },
    references: [],
    usage: (count) => [
      [count.products, 'product'],
      [count.orderItems, 'order line'],
    ],
  },
};

export function createMasterService(key) {
  const config = MASTERS[key];
  const delegate = prisma[config.model];
  const { include, label } = config;

  async function findOrThrow(id) {
    const record = await delegate.findUnique({ where: { id }, include });
    if (!record) throw notFound(label);
    return record;
  }

  /** Same name twice is confusing for Admin, even with different capital letters. */
  async function assertUniqueName(data, existing) {
    const parentChanged = config.model === 'category' && data.parentId !== undefined;
    if (data.name === undefined && !parentChanged) return;

    const where = {
      name: { equals: data.name ?? existing.name, mode: 'insensitive' },
      ...(existing && { NOT: { id: existing.id } }),
    };
    if (config.model === 'category') {
      where.parentId = (data.parentId !== undefined ? data.parentId : existing?.parentId) ?? null;
    }
    const clash = await delegate.findFirst({ where, select: { id: true } });
    if (clash) {
      const message =
        config.model === 'category'
          ? 'A category with this name already exists at this level'
          : `A ${label} with this name already exists`;
      throw fieldError('name', message, 409, 'DUPLICATE');
    }
  }

  async function prepare(data, existing) {
    config.clean?.(data);
    await assertReferences(data, config.references, existing);
    await config.validate?.(data, existing);
    await assertUniqueName(data, existing);
    if (config.hasSlug && (existing === null || data.slug !== undefined)) {
      data.slug = await resolveSlug(delegate, {
        slug: data.slug,
        name: data.name ?? existing.name,
        excludeId: existing?.id,
      });
    }
    return data;
  }

  return {
    config,

    async list({ q, status, page, pageSize }) {
      const where = {
        ...activeFilter(status),
        ...(q && {
          OR: config.search.map((field) => ({ [field]: { contains: q, mode: 'insensitive' } })),
        }),
      };
      return paginate(delegate, { where, orderBy: config.orderBy, include, page, pageSize });
    },

    get: findOrThrow,

    async create(input) {
      const data = await prepare({ ...input }, null);
      return delegate.create({ data, include });
    },

    async update(id, input) {
      const existing = await findOrThrow(id);
      const data = await prepare({ ...input }, existing);
      return delegate.update({ where: { id }, data, include });
    },

    async remove(id) {
      const existing = await findOrThrow(id);
      const uses = config
        .usage(existing._count)
        .filter(([count]) => count > 0)
        .map(([count, noun, nounPlural]) => plural(count, noun, nounPlural));
      if (uses.length) {
        throw new AppError(
          409,
          `This ${label} is used by ${uses.join(' and ')}, so it cannot be deleted. ${
            config.model === 'category' ? 'Unpublish' : 'Deactivate'
          } it instead.`,
          { code: 'IN_USE' },
        );
      }
      await delegate.delete({ where: { id } });
      // The logo, or a category image uploaded before categories stopped having one
      const publicId = config.media ? existing[config.media.idField] : existing.imagePublicId;
      if (publicId) await removeFilesQuietly([{ publicId, kind: 'image' }]);
    },

    /** Category image / brand logo: upload the new file, save, then delete the old one. */
    async setImage(id, file) {
      const { urlField, idField, folder } = config.media;
      const existing = await findOrThrow(id);
      const stored = await storeFile(file.buffer, { kind: 'image', folder });
      let updated;
      try {
        updated = await delegate.update({
          where: { id },
          data: { [urlField]: stored.url, [idField]: stored.publicId },
          include,
        });
      } catch (error) {
        await removeFilesQuietly([{ publicId: stored.publicId, kind: 'image' }]);
        throw error;
      }
      await removeFilesQuietly([{ publicId: existing[idField], kind: 'image' }]);
      return updated;
    },

    async removeImage(id) {
      const { urlField, idField } = config.media;
      const existing = await findOrThrow(id);
      const updated = await delegate.update({
        where: { id },
        data: { [urlField]: null, [idField]: null },
        include,
      });
      await removeFilesQuietly([{ publicId: existing[idField], kind: 'image' }]);
      return updated;
    },
  };
}

/** Everything the product form's dropdowns need, in one request. */
export async function getCatalogueOptions() {
  const base = { select: { id: true, name: true, isActive: true }, orderBy: { name: 'asc' } };
  const [categories, brands, manufacturers, grades, sellers, suppliers] = await Promise.all([
    prisma.category.findMany({
      select: { id: true, name: true, isActive: true, parentId: true },
      orderBy: [{ sortOrder: 'asc' }, { name: 'asc' }],
    }),
    prisma.brand.findMany({ ...base, select: { ...base.select, manufacturerId: true } }),
    prisma.manufacturer.findMany(base),
    prisma.grade.findMany({ ...base, orderBy: [{ sortOrder: 'asc' }, { name: 'asc' }] }),
    prisma.seller.findMany(base),
    prisma.supplier.findMany(base),
  ]);
  return { categories, brands, manufacturers, grades, sellers, suppliers };
}
