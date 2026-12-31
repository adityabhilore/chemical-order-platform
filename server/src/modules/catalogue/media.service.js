// Product images and documents (SDS / TDS / COA PDFs) stored on Cloudinary.
// Order of steps for an upload: check -> store the file -> save the database row.
// If saving the row fails, the stored file is deleted again (no orphans).
// For a delete: remove the row first, then the file (a file left behind is harmless;
// a row pointing to a missing file would show a broken image).
import { UPLOAD_LIMITS } from '@bhilore/shared/constants/catalogue';
import { removeFilesQuietly, storeFile } from '../../lib/fileStorage.js';
import { prisma } from '../../lib/prisma.js';
import { AppError } from '../../utils/AppError.js';
import { getProduct } from './products.service.js';
import { notFound } from './references.js';

async function assertProduct(productId) {
  const product = await prisma.product.findUnique({
    where: { id: productId },
    select: { id: true },
  });
  if (!product) throw notFound('product');
}

async function storeThenSave(file, kind, folder, save) {
  const stored = await storeFile(file.buffer, { kind, folder });
  try {
    await save(stored);
  } catch (error) {
    await removeFilesQuietly([{ publicId: stored.publicId, kind }]);
    throw error;
  }
}

/** Browsers send UTF-8 file names that arrive decoded as latin1; fix and clean them. */
export function cleanFileName(name) {
  let fixed = String(name ?? '');
  const decoded = Buffer.from(fixed, 'latin1').toString('utf8');
  if (!decoded.includes('�')) fixed = decoded;
  const base = fixed
    .split(/[\\/]/)
    .pop()
    .replace(/[\p{Cc}"<>|?*:]/gu, '')
    .trim();
  return (base || 'document.pdf').slice(0, 150);
}

// --- Images ---------------------------------------------------------------

export async function addProductImage(productId, file, { altText }) {
  await assertProduct(productId);
  const count = await prisma.productImage.count({ where: { productId } });
  if (count >= UPLOAD_LIMITS.maxImagesPerProduct) {
    throw new AppError(
      409,
      `A product can have at most ${UPLOAD_LIMITS.maxImagesPerProduct} images.`,
      {
        code: 'LIMIT_REACHED',
      },
    );
  }

  await storeThenSave(file, 'image', 'products', ({ url, publicId, width, height }) =>
    prisma.productImage.create({
      data: { productId, url, publicId, width, height, altText, sortOrder: count },
    }),
  );
  return getProduct(productId);
}

export async function updateProductImage(id, { altText }) {
  const image = await prisma.productImage.findUnique({
    where: { id },
    select: { productId: true },
  });
  if (!image) throw notFound('image');
  await prisma.productImage.update({ where: { id }, data: { altText } });
  return getProduct(image.productId);
}

/** ids = all the product's image ids in the new order; the first is the main image. */
export async function reorderProductImages(productId, ids) {
  await assertProduct(productId);
  const images = await prisma.productImage.findMany({ where: { productId }, select: { id: true } });
  const current = new Set(images.map((image) => image.id));
  const sameSet =
    ids.length === current.size &&
    new Set(ids).size === ids.length &&
    ids.every((id) => current.has(id));
  if (!sameSet) {
    throw new AppError(400, 'The image list has changed. Reload the page and try again.', {
      code: 'STALE_ORDER',
    });
  }
  await prisma.$transaction(
    ids.map((id, index) =>
      prisma.productImage.update({ where: { id }, data: { sortOrder: index } }),
    ),
  );
  return getProduct(productId);
}

export async function deleteProductImage(id) {
  const image = await prisma.productImage.findUnique({ where: { id } });
  if (!image) throw notFound('image');
  await prisma.productImage.delete({ where: { id } });
  await removeFilesQuietly([{ publicId: image.publicId, kind: 'image' }]);
  return getProduct(image.productId);
}

// --- Documents --------------------------------------------------------------

export async function addProductDocument(productId, file, { type, title, isPublic }) {
  await assertProduct(productId);
  const count = await prisma.productDocument.count({ where: { productId } });
  if (count >= UPLOAD_LIMITS.maxDocumentsPerProduct) {
    throw new AppError(
      409,
      `A product can have at most ${UPLOAD_LIMITS.maxDocumentsPerProduct} documents.`,
      { code: 'LIMIT_REACHED' },
    );
  }

  await storeThenSave(file, 'document', 'documents', ({ url, publicId, bytes }) =>
    prisma.productDocument.create({
      data: {
        productId,
        type,
        title,
        isPublic,
        url,
        publicId,
        fileName: cleanFileName(file.originalname),
        fileSizeBytes: bytes,
      },
    }),
  );
  return getProduct(productId);
}

export async function updateProductDocument(id, data) {
  const document = await prisma.productDocument.findUnique({
    where: { id },
    select: { productId: true },
  });
  if (!document) throw notFound('document');
  await prisma.productDocument.update({ where: { id }, data });
  return getProduct(document.productId);
}

export async function deleteProductDocument(id) {
  const document = await prisma.productDocument.findUnique({ where: { id } });
  if (!document) throw notFound('document');
  await prisma.productDocument.delete({ where: { id } });
  await removeFilesQuietly([{ publicId: document.publicId, kind: 'document' }]);
  return getProduct(document.productId);
}
