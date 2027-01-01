// The customer's cart, saved in their account (decision D-049).
//
// Only "which pack" and "how many packs" are stored. Every time the cart is read, names,
// prices and rules come fresh from the catalogue, so the cart always shows today's price.
// A line whose product was unpublished or whose pack was switched off is kept but marked,
// so the customer sees what changed instead of things silently disappearing.
import { ACCOUNT_LIMITS } from '@bhilore/shared/constants/account';
import { quantityProblem } from '@bhilore/shared/schemas/account';
import { Prisma } from '@prisma/client';
import { prisma } from '../../lib/prisma.js';
import { AppError } from '../../utils/AppError.js';

/** Allow-list of what a cart line reads (no private fields: rule 3). */
export const CART_VARIANT_SELECT = {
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
      category: { select: { isActive: true, parent: { select: { isActive: true } } } },
      images: {
        select: { url: true, altText: true },
        orderBy: [{ sortOrder: 'asc' }, { createdAt: 'asc' }],
        take: 1,
      },
    },
  },
};

/** Can customers order this pack right now? Same rule as the public catalogue (D-046). */
export function isOrderable(variant) {
  const { product } = variant;
  return (
    variant.isActive &&
    product.status === 'PUBLISHED' &&
    product.category.isActive &&
    (product.category.parent === null || product.category.parent.isActive)
  );
}

const isOutOfStock = (variant) => variant.availability === 'OUT_OF_STOCK';
const OUT_OF_STOCK_MESSAGE = 'This pack is out of stock. Please remove it or ask us about it.';

/** A price only counts when it is confirmed (rule 4). */
export const confirmedPrice = (variant) =>
  variant.priceStatus === 'CONFIRMED' && variant.price !== null
    ? new Prisma.Decimal(variant.price)
    : null;

/** What is wrong with a line, or null. */
export function lineProblem(variant, quantity) {
  if (!isOrderable(variant)) {
    return {
      code: 'UNAVAILABLE',
      message: 'This product is no longer available. Please remove it.',
    };
  }
  if (isOutOfStock(variant)) return { code: 'OUT_OF_STOCK', message: OUT_OF_STOCK_MESSAGE };
  const message = quantityProblem(quantity, variant);
  return message ? { code: 'QUANTITY', message } : null;
}

function toLine(item) {
  const { variant, quantity } = item;
  const { product } = variant;
  const problem = lineProblem(variant, quantity);
  const price = problem?.code === 'UNAVAILABLE' ? null : confirmedPrice(variant);
  return {
    variantId: variant.id,
    quantity,
    product: {
      name: product.name,
      slug: product.slug,
      casNumber: product.casNumber,
      image: product.images[0] ?? null,
    },
    variant: {
      sku: variant.sku,
      grade: variant.grade?.name ?? null,
      packSize: variant.packSize,
      packUnit: variant.packUnit,
      packagingType: variant.packagingType,
      priceStatus: price ? 'CONFIRMED' : 'ON_REQUEST',
      price: price ? price.toFixed(2) : null,
      minOrderQty: variant.minOrderQty,
      orderQtyStep: variant.orderQtyStep,
      availability: variant.availability,
    },
    lineTotal: price ? price.mul(quantity).toFixed(2) : null,
    problem,
  };
}

/** GET /cart: lines + a summary calculated here, never by the browser (rule 6). */
export async function getCart(userId) {
  const items = await prisma.cartItem.findMany({
    where: { userId },
    select: { quantity: true, variant: { select: CART_VARIANT_SELECT } },
    orderBy: { createdAt: 'asc' },
  });
  const lines = items.map(toLine);
  const subtotal = lines.reduce(
    (sum, line) => (line.lineTotal && !line.problem ? sum.add(line.lineTotal) : sum),
    new Prisma.Decimal(0),
  );
  const problems = lines.filter((line) => line.problem).length;
  return {
    items: lines,
    summary: {
      lineCount: lines.length,
      packCount: lines.reduce((sum, line) => sum + line.quantity, 0),
      subtotal: subtotal.toFixed(2),
      hasUnpricedItems: lines.some((line) => !line.problem && line.lineTotal === null),
      problems,
      canCheckout: lines.length > 0 && problems === 0,
    },
  };
}

async function findOrderableVariant(variantId) {
  const variant = await prisma.productVariant.findUnique({
    where: { id: variantId },
    select: CART_VARIANT_SELECT,
  });
  if (!variant || !isOrderable(variant)) {
    throw new AppError(404, 'This product is no longer available.', {
      code: 'NOT_FOUND',
      details: [{ field: 'variantId', message: 'This product is no longer available' }],
    });
  }
  return variant;
}

function refuseOutOfStock(variant) {
  if (!isOutOfStock(variant)) return;
  throw new AppError(409, 'This pack is out of stock right now. Please ask us about it.', {
    code: 'OUT_OF_STOCK',
  });
}

const quantityError = (message) =>
  new AppError(400, message, {
    code: 'VALIDATION_ERROR',
    details: [{ field: 'quantity', message }],
  });

/** POST /cart/items: adds packs (to what is already in the cart for this pack). */
export async function addItem(userId, { variantId, quantity }) {
  const variant = await findOrderableVariant(variantId);
  refuseOutOfStock(variant);
  const existing = await prisma.cartItem.findUnique({
    where: { userId_variantId: { userId, variantId } },
    select: { quantity: true },
  });
  if (!existing) {
    const lines = await prisma.cartItem.count({ where: { userId } });
    if (lines >= ACCOUNT_LIMITS.maxCartLines) {
      throw new AppError(
        400,
        `Your cart can hold up to ${ACCOUNT_LIMITS.maxCartLines} different items. Send this request first, then start another.`,
        {
          code: 'LIMIT_REACHED',
        },
      );
    }
  }
  const total = (existing?.quantity ?? 0) + quantity;
  const problem = quantityProblem(total, variant);
  if (problem)
    throw quantityError(
      existing ? `${problem} (you already have ${existing.quantity} in your cart)` : problem,
    );

  await prisma.cartItem.upsert({
    where: { userId_variantId: { userId, variantId } },
    create: { userId, variantId, quantity: total },
    update: { quantity: total },
  });
  return getCart(userId);
}

/** PATCH /cart/items/:variantId: sets the number of packs. */
export async function setQuantity(userId, variantId, quantity) {
  const item = await prisma.cartItem.findUnique({
    where: { userId_variantId: { userId, variantId } },
    select: { variant: { select: CART_VARIANT_SELECT } },
  });
  if (!item) throw new AppError(404, 'This item is not in your cart.', { code: 'NOT_FOUND' });
  if (!isOrderable(item.variant)) {
    throw new AppError(409, 'This product is no longer available. Please remove it.', {
      code: 'UNAVAILABLE',
    });
  }
  refuseOutOfStock(item.variant);
  const problem = quantityProblem(quantity, item.variant);
  if (problem) throw quantityError(problem);
  await prisma.cartItem.update({
    where: { userId_variantId: { userId, variantId } },
    data: { quantity },
  });
  return getCart(userId);
}

/**
 * "Order again": puts packs of an earlier order back in the cart, inside the caller's
 * transaction, at today's price and rules. Packs that cannot be ordered now are skipped and
 * reported. A pack already in the cart keeps the larger quantity, so a second click changes
 * nothing. lines: [{ variantId, quantity, name }]; returns { added, adjusted, skipped }.
 */
export async function addOrderedItems(tx, userId, lines) {
  const [variants, cart] = await Promise.all([
    tx.productVariant.findMany({
      where: { id: { in: lines.map((line) => line.variantId).filter(Boolean) } },
      select: CART_VARIANT_SELECT,
    }),
    tx.cartItem.findMany({ where: { userId }, select: { variantId: true, quantity: true } }),
  ]);
  const variantById = new Map(variants.map((variant) => [variant.id, variant]));
  const inCart = new Map(cart.map((item) => [item.variantId, item.quantity]));
  const result = { added: 0, adjusted: 0, skipped: [] };

  for (const { variantId, quantity, name } of lines) {
    const variant = variantById.get(variantId);
    const skip = (reason) => result.skipped.push({ name, reason });
    if (!variant || !isOrderable(variant)) {
      skip('no longer available');
      continue;
    }
    if (isOutOfStock(variant)) {
      skip('out of stock');
      continue;
    }
    // The minimum or step may have changed since the order: go up to the next allowed number
    const { minOrderQty, orderQtyStep } = variant;
    const allowed = Math.ceil(Math.max(quantity, minOrderQty) / orderQtyStep) * orderQtyStep;
    if (quantityProblem(allowed, variant)) {
      skip('quantity not possible now');
      continue;
    }
    const existing = inCart.get(variantId);
    if (existing === undefined && inCart.size >= ACCOUNT_LIMITS.maxCartLines) {
      skip('your cart is full');
      continue;
    }
    if (existing === undefined || existing < allowed) {
      await tx.cartItem.upsert({
        where: { userId_variantId: { userId, variantId } },
        create: { userId, variantId, quantity: allowed },
        update: { quantity: allowed },
      });
      inCart.set(variantId, allowed);
      if (allowed !== quantity) result.adjusted += 1;
    }
    result.added += 1;
  }
  return result;
}

export async function removeItem(userId, variantId) {
  await prisma.cartItem.deleteMany({ where: { userId, variantId } });
  return getCart(userId);
}

export async function clearCart(userId) {
  await prisma.cartItem.deleteMany({ where: { userId } });
  return getCart(userId);
}
