// Enquiries: messages from the Contact page and "Ask about this product" (decision D-065).
// Same rule as order requests: the enquiry is SAVED FIRST, then the emails are sent in the
// background. If an email fails, the enquiry is still in the Admin Panel.
import { z } from 'zod';
import { paginate } from '../../lib/listQuery.js';
import { mailer } from '../../lib/mailer.js';
import { prisma } from '../../lib/prisma.js';
import { AppError } from '../../utils/AppError.js';
import { queueEnquiryNotifications } from '../notifications/notifications.service.js';
import { VISIBLE_PRODUCT } from '../storefront/storefront.service.js';

/**
 * POST /api/v1/enquiries. `website` is the hidden trap field: when a robot fills it, we answer
 * "sent" without saving anything, so the robot learns nothing.
 * `emailCopy`: whether the sender can expect a copy by email (email is set up).
 */
export async function createEnquiry({ website, productId, ...data }) {
  const answer = { received: true, emailCopy: mailer.isConfigured() };
  if (website?.trim()) return answer;

  let productName = null;
  if (productId) {
    const product = await prisma.product.findFirst({
      where: { id: productId, ...VISIBLE_PRODUCT },
      select: { name: true },
    });
    if (!product) {
      throw new AppError(400, 'This product is no longer available.', {
        code: 'VALIDATION_ERROR',
        details: [{ field: 'productId', message: 'This product is no longer available' }],
      });
    }
    productName = product.name;
  }

  const enquiry = await prisma.enquiry.create({
    data: { ...data, productId: productId ?? null, productName },
  });
  await queueEnquiryNotifications(enquiry);
  return answer;
}

// --- Admin ----------------------------------------------------------------------

const STATUSES = ['NEW', 'IN_PROGRESS', 'CLOSED'];

export const adminListQuery = z.object({
  q: z.string().trim().max(100, 'Search text is too long').optional(),
  status: z.enum(['all', ...STATUSES]).default('all'),
  page: z.coerce.number().int().min(1).max(100000).default(1),
  pageSize: z.coerce.number().int().min(1).max(100).default(20),
});

const LIST_SELECT = {
  id: true,
  name: true,
  companyName: true,
  email: true,
  phone: true,
  productName: true,
  status: true,
  createdAt: true,
  message: true,
};

export async function listEnquiries({ q, status, page, pageSize }) {
  const where = {
    ...(status !== 'all' && { status }),
    ...(q && {
      OR: [
        { name: { contains: q, mode: 'insensitive' } },
        { companyName: { contains: q, mode: 'insensitive' } },
        { email: { contains: q, mode: 'insensitive' } },
        { productName: { contains: q, mode: 'insensitive' } },
        ...(q.replace(/\D/g, '').length >= 4
          ? [{ phone: { contains: q.replace(/\D/g, '') } }]
          : []),
      ],
    }),
  };
  const [result, counts] = await Promise.all([
    paginate(prisma.enquiry, {
      where,
      orderBy: [{ createdAt: 'desc' }, { id: 'desc' }],
      select: LIST_SELECT,
      page,
      pageSize,
    }),
    prisma.enquiry.groupBy({ by: ['status'], _count: { _all: true } }),
  ]);
  return {
    ...result,
    items: result.items.map(({ message, ...row }) => ({
      ...row,
      preview: message.length > 140 ? `${message.slice(0, 140)}…` : message,
    })),
    counts: Object.fromEntries(
      STATUSES.map((value) => [
        value,
        counts.find((row) => row.status === value)?._count._all ?? 0,
      ]),
    ),
  };
}

const DETAIL_INCLUDE = {
  product: { select: { id: true, name: true, slug: true, status: true } },
  notifications: {
    orderBy: { createdAt: 'asc' },
    select: {
      id: true,
      type: true,
      recipient: true,
      status: true,
      attempts: true,
      lastError: true,
      sentAt: true,
      createdAt: true,
      updatedAt: true,
    },
  },
};

export async function getEnquiry(id) {
  const enquiry = await prisma.enquiry.findUnique({ where: { id }, include: DETAIL_INCLUDE });
  if (!enquiry) throw new AppError(404, 'This enquiry was not found.', { code: 'NOT_FOUND' });
  return enquiry;
}

export async function updateEnquiry(id, data) {
  await getEnquiry(id);
  return prisma.enquiry.update({ where: { id }, data, include: DETAIL_INCLUDE });
}
