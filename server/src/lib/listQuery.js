// Reads ?q=&status=&page=&pageSize= for Admin lists and builds the paged response.
import { z } from 'zod';

export const listQuerySchema = z.object({
  q: z.string().trim().max(100, 'Search text is too long').optional(),
  status: z.enum(['all', 'active', 'inactive']).default('all'),
  page: z.coerce.number().int().min(1).max(100000).default(1),
  pageSize: z.coerce.number().int().min(1).max(100).default(20),
});

/** isActive filter for ?status= */
export function activeFilter(status) {
  if (status === 'active') return { isActive: true };
  if (status === 'inactive') return { isActive: false };
  return {};
}

/** Runs the count and the page query together. */
export async function paginate(delegate, { where, orderBy, include, select, page, pageSize }) {
  const [total, items] = await Promise.all([
    delegate.count({ where }),
    delegate.findMany({
      where,
      orderBy,
      ...(include && { include }),
      ...(select && { select }),
      skip: (page - 1) * pageSize,
      take: pageSize,
    }),
  ]);
  return { items, total, page, pageSize, totalPages: Math.max(1, Math.ceil(total / pageSize)) };
}
