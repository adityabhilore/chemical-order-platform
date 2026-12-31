// Admin Panel: notification log (Phase 7, decision D-060).
// Shows every email the system tried to send, and lets the team send a failed ORDER or
// ENQUIRY email again (Phase 8). Account emails (confirm email, reset password) contain a one-time secret that is
// never stored, so they cannot be re-sent from here: the customer asks for a new link.
import { z } from 'zod';
import { env } from '../../../config/env.js';
import { paginate } from '../../../lib/listQuery.js';
import { prisma } from '../../../lib/prisma.js';
import { AppError } from '../../../utils/AppError.js';
import {
  deliverNotification,
  isTeamEmail,
  NO_ADMIN_RECIPIENT,
  RETRYABLE_TYPES,
} from '../../notifications/notifications.service.js';

const STATUSES = ['PENDING', 'SENT', 'FAILED'];
const TYPES = [
  'ORDER_REQUEST_CUSTOMER',
  'ORDER_REQUEST_ADMIN',
  'ORDER_STATUS_CUSTOMER',
  'ORDER_CANCELLED_ADMIN',
  'ACCOUNT_EMAIL_VERIFICATION',
  'ACCOUNT_PASSWORD_RESET',
  'ENQUIRY_ADMIN',
  'ENQUIRY_CUSTOMER',
];
/** A PENDING row older than this was interrupted (e.g. the server restarted while sending). */
const STUCK_AFTER_MS = 10 * 60_000;

export const notificationListQuerySchema = z.object({
  q: z.string().trim().max(100, 'Search text is too long').optional(),
  status: z.enum(STATUSES).optional(),
  type: z.enum(TYPES).optional(),
  page: z.coerce.number().int().min(1).max(100000).default(1),
  pageSize: z.coerce.number().int().min(1).max(100).default(25),
});

const SELECT = {
  id: true,
  type: true,
  channel: true,
  recipient: true,
  status: true,
  attempts: true,
  lastError: true,
  sentAt: true,
  createdAt: true,
  updatedAt: true,
  order: { select: { orderNumber: true } },
  enquiry: { select: { id: true, name: true } },
};

const isStuck = (row, now = Date.now()) =>
  row.status === 'PENDING' && now - new Date(row.updatedAt).getTime() > STUCK_AFTER_MS;

function present(row) {
  return {
    ...row,
    canRetry:
      RETRYABLE_TYPES.includes(row.type) &&
      Boolean(row.order || row.enquiry) &&
      (row.status === 'FAILED' || isStuck(row)),
  };
}

/** GET /admin/notifications: newest first, with counts per status for the tabs. */
export async function listNotifications({ q, status, type, page, pageSize }) {
  const where = {
    ...(status && { status }),
    ...(type && { type }),
    ...(q && {
      OR: [
        { recipient: { contains: q, mode: 'insensitive' } },
        { order: { orderNumber: { contains: q, mode: 'insensitive' } } },
        { enquiry: { name: { contains: q, mode: 'insensitive' } } },
      ],
    }),
  };
  const [result, counts] = await Promise.all([
    paginate(prisma.notificationLog, {
      where,
      orderBy: [{ createdAt: 'desc' }],
      select: SELECT,
      page,
      pageSize,
    }),
    prisma.notificationLog.groupBy({ by: ['status'], _count: { _all: true } }),
  ]);
  return {
    ...result,
    items: result.items.map((row) => present(row)),
    counts: Object.fromEntries(
      STATUSES.map((value) => [
        value,
        counts.find((row) => row.status === value)?._count._all ?? 0,
      ]),
    ),
  };
}

/**
 * POST /admin/notifications/:id/retry. Claims the row first (one statement), so two
 * clicks at the same moment cannot send the email twice. Waits for the result.
 */
export async function retryNotification(id) {
  const row = await prisma.notificationLog.findUnique({ where: { id }, select: SELECT });
  if (!row) throw new AppError(404, 'This notification was not found.', { code: 'NOT_FOUND' });
  if (!present(row).canRetry) {
    const message = RETRYABLE_TYPES.includes(row.type)
      ? 'Only failed emails can be sent again.'
      : 'Account emails contain a one-time link and cannot be sent again. The customer can ask for a new link.';
    throw new AppError(409, message, { code: 'NOT_RETRYABLE' });
  }

  // A team email saved before ADMIN_NOTIFY_EMAIL was set goes to the team addresses now
  const recipient =
    isTeamEmail(row.type) && row.recipient === NO_ADMIN_RECIPIENT && env.ADMIN_NOTIFY_EMAIL.length
      ? env.ADMIN_NOTIFY_EMAIL.join(', ')
      : row.recipient;

  const { count } = await prisma.notificationLog.updateMany({
    where: { id, status: row.status, updatedAt: row.updatedAt },
    data: { status: 'PENDING', recipient },
  });
  if (count === 0) {
    throw new AppError(409, 'This email is already being sent. Reload the page in a moment.', {
      code: 'ALREADY_SENDING',
    });
  }

  const sent = await deliverNotification(id, row.type);
  const updated = await prisma.notificationLog.findUnique({ where: { id }, select: SELECT });
  return { notification: present(updated), sent };
}
