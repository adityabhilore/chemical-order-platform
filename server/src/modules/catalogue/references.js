// Checks the records a form links to (category, brand, grade…).
import { prisma } from '../../lib/prisma.js';
import { AppError } from '../../utils/AppError.js';

const REFERENCES = {
  parentId: { model: 'category', label: 'category' },
  categoryId: { model: 'category', label: 'category' },
  brandId: { model: 'brand', label: 'brand' },
  manufacturerId: { model: 'manufacturer', label: 'manufacturer' },
  sellerId: { model: 'seller', label: 'seller' },
  gradeId: { model: 'grade', label: 'grade' },
  supplierId: { model: 'supplier', label: 'supplier' },
};

/** Throws a 400 shaped exactly like a form validation error. */
export function fieldError(field, message, status = 400, code = 'VALIDATION_ERROR') {
  return new AppError(status, 'Some fields are invalid.', {
    code,
    details: [{ field, message }],
  });
}

/**
 * Every linked record must exist. A NEWLY chosen one must also be active; keeping an
 * inactive one that was already set is allowed (so old records can still be edited).
 * @param {object} data      validated input
 * @param {string[]} fields  e.g. ['categoryId', 'brandId']
 * @param {object|null} existing  the stored record when editing
 */
export async function assertReferences(data, fields, existing = null) {
  const details = [];
  for (const field of fields) {
    const id = data[field];
    if (id === undefined || id === null) continue;
    if (existing && existing[field] === id) continue;

    const { model, label } = REFERENCES[field];
    const record = await prisma[model].findUnique({
      where: { id },
      select: { isActive: true },
    });
    if (!record) {
      details.push({ field, message: `This ${label} no longer exists. Reload and choose again` });
    } else if (!record.isActive) {
      details.push({ field, message: `This ${label} is inactive. Activate it or choose another` });
    }
  }
  if (details.length) {
    throw new AppError(400, 'Some fields are invalid.', { code: 'VALIDATION_ERROR', details });
  }
}

export function notFound(label) {
  return new AppError(404, `This ${label} was not found. It may have been deleted.`, {
    code: 'NOT_FOUND',
  });
}
