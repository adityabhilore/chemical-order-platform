// Admin Panel: order requests (Phase 7, decisions D-057 and D-058).
//
// Admins see everything about an order, including the PRIVATE fields customers never
// see (source type, seller, internal notes, who changed what). Every change is logged:
// status changes in OrderStatusHistory, price changes in OrderPriceChange.
import { ORDER_STATUSES } from '@bhilore/shared/constants/account';
import { Prisma } from '@prisma/client';
import { z } from 'zod';
import { paginate } from '../../../lib/listQuery.js';
import { prisma } from '../../../lib/prisma.js';
import { AppError } from '../../../utils/AppError.js';

const STATUS_VALUES = ORDER_STATUSES.map((status) => status.value);
const statusLabel = (value) => ORDER_STATUSES.find((status) => status.value === value)?.label;

const notFound = () =>
  new AppError(404, 'This order request was not found.', { code: 'NOT_FOUND' });

export const adminOrderListQuerySchema = z.object({
  q: z.string().trim().max(100, 'Search text is too long').optional(),
  status: z.enum(STATUS_VALUES).optional(),
  // "needs-price" = requests that still have "Request a Quote" lines
  pricing: z.enum(['needs-price']).optional(),
  customerId: z.uuid().optional(),
  page: z.coerce.number().int().min(1).max(100000).default(1),
  pageSize: z.coerce.number().int().min(1).max(100).default(20),
});

const LIST_SELECT = {
  id: true,
  orderNumber: true,
  status: true,
  createdAt: true,
  updatedAt: true,
  contactName: true,
  companyName: true,
  email: true,
  phone: true,
  city: true,
  state: true,
  subtotal: true,
  hasUnpricedItems: true,
  items: { select: { productName: true }, orderBy: { id: 'asc' } },
};

/** GET /admin/orders: newest first, with search and filters. */
export async function listOrders({ q, status, pricing, customerId, page, pageSize }) {
  const where = {
    ...(status && { status }),
    ...(pricing === 'needs-price' && { hasUnpricedItems: true }),
    ...(customerId && { userId: customerId }),
    ...(q && {
      OR: [
        { orderNumber: { contains: q, mode: 'insensitive' } },
        { companyName: { contains: q, mode: 'insensitive' } },
        { contactName: { contains: q, mode: 'insensitive' } },
        { email: { contains: q, mode: 'insensitive' } },
        { phone: { contains: q.replace(/\D/g, '') || q } },
        { items: { some: { productName: { contains: q, mode: 'insensitive' } } } },
      ],
    }),
  };
  const result = await paginate(prisma.order, {
    where,
    orderBy: [{ createdAt: 'desc' }],
    select: LIST_SELECT,
    page,
    pageSize,
  });
  return {
    ...result,
    items: result.items.map(({ items, ...order }) => ({
      ...order,
      itemCount: items.length,
      productNames: items.slice(0, 3).map((item) => item.productName),
    })),
  };
}

const PERSON = { select: { id: true, name: true, role: true } };

const DETAIL_INCLUDE = {
  user: {
    select: {
      id: true,
      name: true,
      email: true,
      phone: true,
      isActive: true,
      emailVerifiedAt: true,
      createdAt: true,
      _count: { select: { orders: true } },
    },
  },
  items: {
    orderBy: { id: 'asc' },
    include: { seller: { select: { id: true, name: true } } }, // [PRIVATE] Admin only
  },
  statusHistory: { orderBy: { createdAt: 'asc' }, include: { changedBy: PERSON } },
  priceChanges: { orderBy: { createdAt: 'desc' }, include: { changedBy: PERSON } },
  notifications: {
    orderBy: { createdAt: 'desc' },
    select: {
      id: true,
      type: true,
      channel: true,
      recipient: true,
      status: true,
      attempts: true,
      lastError: true,
      sentAt: true,
      createdAt: true,
    },
  },
};

/** GET /admin/orders/:orderNumber: everything, including private fields. */
export async function getOrder(orderNumber) {
  const order = await prisma.order.findUnique({ where: { orderNumber }, include: DETAIL_INCLUDE });
  if (!order) throw notFound();
  return order;
}

/**
 * POST /admin/orders/:orderNumber/status. Any status may be chosen (D-057), but only from
 * the status the admin was looking at: two admins cannot silently overwrite each other.
 * No email to the customer (owner's decision); the customer sees it on their order page.
 */
export async function changeStatus(
  adminId,
  orderNumber,
  { status, expectedStatus, note, cancelReason },
) {
  await prisma.$transaction(async (tx) => {
    const current = await tx.order.findUnique({
      where: { orderNumber },
      select: { id: true, status: true },
    });
    if (!current) throw notFound();
    const { count } = await tx.order.updateMany({
      where: { id: current.id, status: expectedStatus },
      // The cancel reason is shown to the customer only while the request is cancelled
      data: { status, cancelReason: status === 'CANCELLED' ? (cancelReason ?? null) : null },
    });
    if (count === 0) {
      throw new AppError(
        409,
        `The status was changed in the meantime (it is now ${statusLabel(current.status)}). Reload the page and try again.`,
        { code: 'ORDER_STATUS_CHANGED' },
      );
    }
    await tx.orderStatusHistory.create({
      data: {
        orderId: current.id,
        fromStatus: expectedStatus,
        toStatus: status,
        changedById: adminId,
        note:
          [
            note,
            status === 'CANCELLED' && cancelReason
              ? `Reason for the customer: ${cancelReason}`
              : null,
          ]
            .filter(Boolean)
            .join('\n') || null,
      },
    });
  });
  return getOrder(orderNumber);
}

const samePrice = (a, b) => (a == null || b == null ? a == null && b == null : a.equals(b));

/**
 * PATCH /admin/orders/:orderNumber/prices (D-058). The admin sends a price per line
 * (or empty = "Request a Quote"). The server recalculates every line total, the subtotal
 * and the "has quote items" flag: totals are never taken from the browser (rule 6).
 */
export async function updatePrices(adminId, orderNumber, { items }) {
  const ids = items.map((item) => item.id);
  if (new Set(ids).size !== ids.length) {
    throw new AppError(400, 'Each line can only be listed once.', { code: 'VALIDATION_ERROR' });
  }

  const changed = await prisma.$transaction(async (tx) => {
    // Lock the order row: two admins saving prices at once are applied one after the other
    const [locked] = await tx.$queryRaw`
      SELECT "id", "status" FROM "Order" WHERE "orderNumber" = ${orderNumber} FOR UPDATE`;
    if (!locked) throw notFound();
    if (locked.status === 'CANCELLED') {
      throw new AppError(
        409,
        'This request is cancelled, so its prices cannot be changed. Change its status first.',
        { code: 'ORDER_CANCELLED' },
      );
    }

    const lines = await tx.orderItem.findMany({ where: { orderId: locked.id } });
    const byId = new Map(lines.map((line) => [line.id, line]));
    const unknown = items.findIndex((item) => !byId.has(item.id));
    if (unknown !== -1) {
      throw new AppError(400, 'One of the lines does not belong to this request.', {
        code: 'VALIDATION_ERROR',
        details: [{ field: `items.${unknown}.id`, message: 'This line was not found' }],
      });
    }

    let count = 0;
    for (const input of items) {
      const line = byId.get(input.id);
      const newPrice = input.unitPrice == null ? null : new Prisma.Decimal(input.unitPrice);
      if (samePrice(line.unitPrice, newPrice)) continue;
      const lineTotal = newPrice ? newPrice.mul(line.quantity) : null;
      await tx.orderItem.update({
        where: { id: line.id },
        data: {
          priceStatus: newPrice ? 'CONFIRMED' : 'ON_REQUEST',
          unitPrice: newPrice,
          lineTotal,
        },
      });
      await tx.orderPriceChange.create({
        data: {
          orderId: locked.id,
          orderItemId: line.id,
          productName: line.productName,
          variantSku: line.variantSku,
          oldUnitPrice: line.unitPrice,
          newUnitPrice: newPrice,
          changedById: adminId,
        },
      });
      byId.set(line.id, { ...line, unitPrice: newPrice, lineTotal });
      count += 1;
    }

    if (count > 0) {
      // Recalculate from ALL lines (Decimal maths, never floating point)
      let subtotal = new Prisma.Decimal(0);
      let hasUnpricedItems = false;
      for (const line of byId.values()) {
        if (line.lineTotal) subtotal = subtotal.add(line.lineTotal);
        else hasUnpricedItems = true;
      }
      await tx.order.update({ where: { id: locked.id }, data: { subtotal, hasUnpricedItems } });
    }
    return count;
  });

  return { order: await getOrder(orderNumber), changed };
}

/** PATCH /admin/orders/:orderNumber/notes: private team notes (never shown to the customer). */
export async function updateNotes(orderNumber, { internalNotes }) {
  const { count } = await prisma.order.updateMany({
    where: { orderNumber },
    data: { internalNotes: internalNotes ?? null },
  });
  if (count === 0) throw notFound();
  return getOrder(orderNumber);
}
