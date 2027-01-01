// Customer order requests (decision D-051).
//
// Sending a request, step by step, inside ONE database transaction:
//   1. lock this customer (a double click cannot create two orders)
//   2. read the cart fresh from the database (the browser sends only address + note)
//   3. check every line is still orderable with valid quantities
//   4. take the next number ORQ-YYYY-NNNNNN (one atomic SQL statement)
//   5. save the order with a SNAPSHOT of each line and totals calculated here (rule 6)
//   6. empty the cart
// Only after the transaction has committed are the emails created and sent (rule 5).
import { ORDER_STATUSES } from '@bhilore/shared/constants/account';
import { Prisma } from '@prisma/client';
import { z } from 'zod';
import { formatPack, yearInIndia } from '../../lib/format.js';
import { prisma } from '../../lib/prisma.js';
import { AppError } from '../../utils/AppError.js';
import { addOrderedItems, confirmedPrice, getCart, lineProblem } from '../cart/cart.service.js';
import { queueOrderNotifications } from '../notifications/notifications.service.js';

/** Allow-list of what a customer sees of their own order (no private fields: rule 3). */
const CUSTOMER_ORDER_SELECT = {
  orderNumber: true,
  status: true,
  createdAt: true,
  updatedAt: true,
  contactName: true,
  companyName: true,
  email: true,
  phone: true,
  gstin: true,
  addressLine1: true,
  addressLine2: true,
  city: true,
  state: true,
  pincode: true,
  country: true,
  customerNote: true,
  subtotal: true,
  hasUnpricedItems: true,
  currency: true,
  cancelReason: true,
  items: {
    select: {
      id: true,
      productName: true,
      productSlug: true,
      casNumber: true,
      brandName: true,
      variantSku: true,
      gradeName: true,
      packSize: true,
      packUnit: true,
      packagingType: true,
      quantity: true,
      priceStatus: true,
      unitPrice: true,
      lineTotal: true,
    },
    orderBy: { id: 'asc' },
  },
  statusHistory: { select: { toStatus: true, createdAt: true }, orderBy: { createdAt: 'asc' } },
  // Only whether our "we received your request" email went out (the page says so honestly)
  notifications: {
    where: { type: 'ORDER_REQUEST_CUSTOMER' },
    select: { status: true },
    orderBy: { createdAt: 'desc' },
    take: 1,
  },
};

function toCustomerOrder(order) {
  const {
    addressLine1,
    addressLine2,
    city,
    state,
    pincode,
    country,
    statusHistory,
    notifications,
    ...rest
  } = order;
  return {
    ...rest,
    address: { line1: addressLine1, line2: addressLine2, city, state, pincode, country },
    history: statusHistory.map((entry) => ({ status: entry.toStatus, at: entry.createdAt })),
    canCancel: order.status === 'PENDING',
    confirmationEmail: notifications[0]?.status ?? null, // PENDING | SENT | FAILED
  };
}

const notFound = () =>
  new AppError(404, 'This order request was not found.', { code: 'NOT_FOUND' });

/** Everything needed for the snapshot, INCLUDING private fields that stay in the database. */
const CHECKOUT_VARIANT_SELECT = {
  id: true,
  sku: true,
  packSize: true,
  packUnit: true,
  packagingType: true,
  priceStatus: true,
  price: true,
  minOrderQty: true,
  orderQtyStep: true,
  availability: true,
  isActive: true,
  grade: { select: { name: true } },
  product: {
    select: {
      id: true,
      name: true,
      slug: true,
      casNumber: true,
      status: true,
      sourceType: true, // [PRIVATE] snapshot for the team
      sellerId: true, // [PRIVATE]
      brand: { select: { name: true } },
      category: { select: { isActive: true, parent: { select: { isActive: true } } } },
    },
  },
};

/** One cart change at a time per customer, until the transaction ends. */
const lockCustomer = (tx, userId) =>
  tx.$executeRaw`SELECT pg_advisory_xact_lock(hashtextextended(${userId}, 0))`;

/** Next ORQ-YYYY-NNNNNN. One statement: two customers at the same moment get different numbers. */
async function nextOrderNumber(tx) {
  const year = yearInIndia();
  const [row] = await tx.$queryRaw`
    INSERT INTO "OrderCounter" ("year", "lastValue") VALUES (${year}, 1)
    ON CONFLICT ("year") DO UPDATE SET "lastValue" = "OrderCounter"."lastValue" + 1
    RETURNING "lastValue"`;
  return `ORQ-${year}-${String(row.lastValue).padStart(6, '0')}`;
}

/** POST /orders */
export async function placeOrder(user, { addressId, customerNote }) {
  if (!user.emailVerifiedAt) {
    throw new AppError(403, 'Please confirm your email address before sending an order request.', {
      code: 'EMAIL_NOT_VERIFIED',
    });
  }
  if (!user.customerProfile) {
    throw new AppError(400, 'Please add your company name in My account first.', {
      code: 'PROFILE_INCOMPLETE',
    });
  }

  const order = await prisma.$transaction(async (tx) => {
    // 1. One order request at a time per customer
    await lockCustomer(tx, user.id);

    // 2. The cart, fresh from the database
    const cart = await tx.cartItem.findMany({
      where: { userId: user.id },
      select: { quantity: true, variant: { select: CHECKOUT_VARIANT_SELECT } },
      orderBy: { createdAt: 'asc' },
    });
    if (cart.length === 0) {
      throw new AppError(400, 'Your cart is empty.', { code: 'CART_EMPTY' });
    }

    // 3. Every line must still be orderable
    const problems = cart
      .map((item) => ({ item, problem: lineProblem(item.variant, item.quantity) }))
      .filter(({ problem }) => problem)
      .map(({ item, problem }) => ({
        field: item.variant.id,
        message: `${item.variant.product.name}: ${problem.message}`,
      }));
    if (problems.length) {
      throw new AppError(409, 'Some items in your cart have changed. Please review your cart.', {
        code: 'CART_CHANGED',
        details: problems,
      });
    }

    const address = await tx.address.findFirst({ where: { id: addressId, userId: user.id } });
    if (!address) {
      throw new AppError(400, 'Choose one of your saved addresses.', {
        code: 'VALIDATION_ERROR',
        details: [{ field: 'addressId', message: 'Choose one of your saved addresses' }],
      });
    }

    // 4 + 5. Number, snapshot and totals (Decimal maths, never floating point)
    const orderNumber = await nextOrderNumber(tx);
    let subtotal = new Prisma.Decimal(0);
    let hasUnpricedItems = false;
    const items = cart.map(({ variant, quantity }) => {
      const unitPrice = confirmedPrice(variant);
      const lineTotal = unitPrice ? unitPrice.mul(quantity) : null;
      if (lineTotal) subtotal = subtotal.add(lineTotal);
      else hasUnpricedItems = true;
      return {
        productId: variant.product.id,
        variantId: variant.id,
        sellerId: variant.product.sellerId,
        productName: variant.product.name,
        productSlug: variant.product.slug,
        casNumber: variant.product.casNumber,
        brandName: variant.product.brand?.name ?? null,
        variantSku: variant.sku,
        gradeName: variant.grade?.name ?? null,
        packSize: variant.packSize,
        packUnit: variant.packUnit,
        packagingType: variant.packagingType,
        quantity,
        priceStatus: unitPrice ? 'CONFIRMED' : 'ON_REQUEST',
        unitPrice,
        lineTotal,
        sourceType: variant.product.sourceType,
      };
    });

    const created = await tx.order.create({
      data: {
        orderNumber,
        userId: user.id,
        status: 'PENDING',
        contactName: address.contactName,
        companyName: user.customerProfile.companyName,
        email: user.email,
        phone: address.phone,
        gstin: user.customerProfile.gstin,
        addressLine1: address.line1,
        addressLine2: address.line2,
        city: address.city,
        state: address.state,
        pincode: address.pincode,
        country: address.country,
        customerNote: customerNote ?? null,
        subtotal,
        hasUnpricedItems,
        items: { create: items },
        statusHistory: {
          create: { toStatus: 'PENDING', changedById: user.id, note: 'Sent by the customer' },
        },
      },
      select: { id: true, email: true, orderNumber: true },
    });

    // 6. Empty the cart
    await tx.cartItem.deleteMany({ where: { userId: user.id } });
    return created;
  });

  // The order is saved. Emails are extra: a problem here must never undo or hide it.
  try {
    await queueOrderNotifications(order, ['ORDER_REQUEST_CUSTOMER', 'ORDER_REQUEST_ADMIN']);
  } catch (error) {
    console.error('[orders] could not queue notifications for order', order.id, error);
  }
  return getOrder(user.id, order.orderNumber);
}

export const orderListQuerySchema = z.object({
  status: z.enum(ORDER_STATUSES.map((status) => status.value)).optional(),
  page: z.coerce.number().int().min(1).max(10000).default(1),
  pageSize: z.coerce.number().int().min(1).max(50).default(10),
});

/** GET /orders: the customer's own requests, newest first. */
export async function listOrders(userId, { status, page, pageSize }) {
  const where = { userId, ...(status && { status }) };
  const [total, rows] = await Promise.all([
    prisma.order.count({ where }),
    prisma.order.findMany({
      where,
      orderBy: { createdAt: 'desc' },
      skip: (page - 1) * pageSize,
      take: pageSize,
      select: {
        orderNumber: true,
        status: true,
        createdAt: true,
        subtotal: true,
        hasUnpricedItems: true,
        items: { select: { productName: true, quantity: true }, orderBy: { id: 'asc' } },
      },
    }),
  ]);
  return {
    items: rows.map(({ items, ...order }) => ({
      ...order,
      itemCount: items.length,
      productNames: items.slice(0, 3).map((item) => item.productName),
    })),
    total,
    page,
    pageSize,
    totalPages: Math.max(1, Math.ceil(total / pageSize)),
  };
}

/** GET /orders/:orderNumber: only the customer's own (someone else's answers 404). */
export async function getOrder(userId, orderNumber) {
  const order = await prisma.order.findFirst({
    where: { orderNumber, userId },
    select: CUSTOMER_ORDER_SELECT,
  });
  if (!order) throw notFound();
  return toCustomerOrder(order);
}

/** POST /orders/:orderNumber/cancel: only while PENDING (decision D-055). */
export async function cancelOrder(userId, orderNumber, reason) {
  const order = await prisma.$transaction(async (tx) => {
    const current = await tx.order.findFirst({
      where: { orderNumber, userId },
      select: { id: true, status: true },
    });
    if (!current) throw notFound();
    // Atomic: if the team confirms it at the same moment, only one change wins
    const { count } = await tx.order.updateMany({
      where: { id: current.id, status: 'PENDING' },
      data: { status: 'CANCELLED', cancelReason: reason ?? null },
    });
    if (count === 0) {
      throw new AppError(
        409,
        'This request can no longer be cancelled online because our team is already working on it. Please contact us.',
        {
          code: 'ORDER_NOT_CANCELLABLE',
        },
      );
    }
    await tx.orderStatusHistory.create({
      data: {
        orderId: current.id,
        fromStatus: 'PENDING',
        toStatus: 'CANCELLED',
        changedById: userId,
        note: 'Cancelled by the customer',
      },
    });
    return tx.order.findUnique({ where: { id: current.id }, select: { id: true, email: true } });
  });

  try {
    await queueOrderNotifications(order, ['ORDER_CANCELLED_ADMIN']);
  } catch (error) {
    console.error('[orders] could not queue cancel notification for order', order.id, error);
  }
  return getOrder(userId, orderNumber);
}

/**
 * POST /orders/:orderNumber/reorder: fills the cart with the packs of an earlier request
 * (any status, own requests only). Nothing is sent: the customer checks the cart first.
 */
export async function reorder(userId, orderNumber) {
  const result = await prisma.$transaction(async (tx) => {
    await lockCustomer(tx, userId);
    const order = await tx.order.findFirst({
      where: { orderNumber, userId },
      select: {
        items: {
          select: {
            variantId: true,
            quantity: true,
            productName: true,
            packSize: true,
            packUnit: true,
            packagingType: true,
          },
          orderBy: { id: 'asc' },
        },
      },
    });
    if (!order) throw notFound();
    const lines = order.items.map((item) => ({
      variantId: item.variantId,
      quantity: item.quantity,
      name: `${item.productName}, ${formatPack(item.packSize, item.packUnit, item.packagingType)}`,
    }));
    return addOrderedItems(tx, userId, lines);
  });
  return { cart: await getCart(userId), ...result };
}
