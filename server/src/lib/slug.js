// Web addresses for records, e.g. "Sodium Hydroxide (Flakes)" -> "sodium-hydroxide-flakes".
// Admin may type their own slug; when left empty it is made from the name (decision D-039).
import { AppError } from '../utils/AppError.js';

export function slugify(text) {
  const slug = String(text)
    .normalize('NFKD')
    .replace(/[̀-ͯ]/g, '') // remove accents
    .toLowerCase()
    .replace(/&/g, ' and ')
    .replace(/[^a-z0-9]+/g, '-')
    .replace(/^-+|-+$/g, '')
    .slice(0, 100)
    .replace(/-+$/, '');
  return slug || 'item';
}

/**
 * Returns the slug to save.
 * - Typed by Admin: used as-is; if another record has it -> 409 on the slug field.
 * - Empty: made from the name; "-2", "-3"… is added if needed to keep it unique.
 * @param {object} delegate  Prisma model, e.g. prisma.brand
 */
export async function resolveSlug(delegate, { slug, name, excludeId }) {
  const notSelf = excludeId ? { NOT: { id: excludeId } } : {};

  if (slug) {
    const taken = await delegate.findFirst({ where: { slug, ...notSelf }, select: { id: true } });
    if (taken) {
      throw new AppError(409, 'This web address (slug) is already used.', {
        code: 'DUPLICATE',
        details: [{ field: 'slug', message: 'Already used by another record' }],
      });
    }
    return slug;
  }

  const base = slugify(name);
  const rows = await delegate.findMany({
    where: { slug: { startsWith: base }, ...notSelf },
    select: { slug: true },
  });
  const taken = new Set(rows.map((row) => row.slug));
  if (!taken.has(base)) return base;
  for (let number = 2; ; number += 1) {
    const candidate = `${base}-${number}`;
    if (!taken.has(candidate)) return candidate;
  }
}
