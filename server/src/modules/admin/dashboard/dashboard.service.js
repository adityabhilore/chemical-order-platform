// Admin dashboard (Phase 7, decision D-061). Every number is read from the database at
// request time: nothing is hardcoded (rule 9). Days are counted in Indian time (IST).
import { prisma } from '../../../lib/prisma.js';

const DAY_MS = 24 * 60 * 60_000;
const CHART_DAYS = 30;
const TOP_PRODUCT_DAYS = 90;

/** "2026-12-17" for a moment, in Indian time. */
const istDay = (date) =>
  new Intl.DateTimeFormat('en-CA', { timeZone: 'Asia/Kolkata' }).format(date);

/** The last `days` calendar days in IST, oldest first, and the moment the first one starts. */
function lastDays(days, now = new Date()) {
  const keys = [];
  for (let back = days - 1; back >= 0; back -= 1)
    keys.push(istDay(new Date(now.getTime() - back * DAY_MS)));
  return { keys, since: new Date(`${keys[0]}T00:00:00+05:30`) };
}

const countBy = (rows, key) => Object.fromEntries(rows.map((row) => [row[key], row._count._all]));

/** GET /admin/dashboard */
export async function getDashboard(now = new Date()) {
  const chart = lastDays(CHART_DAYS, now);
  const since30 = chart.since;
  const since90 = new Date(now.getTime() - TOP_PRODUCT_DAYS * DAY_MS);

  const [
    ordersByStatus,
    ordersLast30,
    needsPrice,
    pricedValue,
    customers,
    newCustomers,
    blockedCustomers,
    unverifiedCustomers,
    productsByStatus,
    failedEmails,
    newEnquiries,
    perDay,
    recentPending,
    topProducts,
  ] = await Promise.all([
    prisma.order.groupBy({ by: ['status'], _count: { _all: true } }),
    prisma.order.count({ where: { createdAt: { gte: since30 } } }),
    prisma.order.count({
      where: { hasUnpricedItems: true, status: { notIn: ['CANCELLED', 'DELIVERED'] } },
    }),
    prisma.order.aggregate({
      where: { createdAt: { gte: since30 }, status: { not: 'CANCELLED' } },
      _sum: { subtotal: true },
    }),
    prisma.user.count({ where: { role: 'CUSTOMER' } }),
    prisma.user.count({ where: { role: 'CUSTOMER', createdAt: { gte: since30 } } }),
    prisma.user.count({ where: { role: 'CUSTOMER', isActive: false } }),
    prisma.user.count({ where: { role: 'CUSTOMER', emailVerifiedAt: null } }),
    prisma.product.groupBy({ by: ['status'], _count: { _all: true } }),
    prisma.notificationLog.count({ where: { status: 'FAILED' } }),
    prisma.enquiry.count({ where: { status: 'NEW' } }),
    prisma.$queryRaw`
      SELECT to_char(("createdAt" AT TIME ZONE 'UTC') AT TIME ZONE 'Asia/Kolkata', 'YYYY-MM-DD') AS "day",
             COUNT(*)::int AS "count"
      FROM "Order" WHERE "createdAt" >= ${since30}
      GROUP BY 1`,
    prisma.order.findMany({
      where: { status: 'PENDING' },
      orderBy: { createdAt: 'asc' }, // oldest first: they have waited longest
      take: 6,
      select: {
        orderNumber: true,
        companyName: true,
        contactName: true,
        createdAt: true,
        subtotal: true,
        hasUnpricedItems: true,
        _count: { select: { items: true } },
      },
    }),
    prisma.$queryRaw`
      SELECT oi."productName" AS "name",
             MAX(oi."productId"::text) AS "productId",
             COUNT(DISTINCT oi."orderId")::int AS "requests",
             SUM(oi."quantity")::int AS "packs"
      FROM "OrderItem" oi JOIN "Order" o ON o."id" = oi."orderId"
      WHERE o."createdAt" >= ${since90} AND o."status" <> 'CANCELLED'
      GROUP BY oi."productName"
      ORDER BY "requests" DESC, "packs" DESC, "name" ASC
      LIMIT 5`,
  ]);

  const statusCounts = countBy(ordersByStatus, 'status');
  const perDayMap = new Map(perDay.map((row) => [row.day, row.count]));

  return {
    orders: {
      byStatus: statusCounts,
      total: ordersByStatus.reduce((sum, row) => sum + row._count._all, 0),
      pending: statusCounts.PENDING ?? 0,
      needsPrice,
      last30Days: ordersLast30,
      pricedValueLast30Days: pricedValue._sum.subtotal ?? '0',
    },
    customers: {
      total: customers,
      newLast30Days: newCustomers,
      blocked: blockedCustomers,
      emailNotConfirmed: unverifiedCustomers,
    },
    products: countBy(productsByStatus, 'status'),
    failedEmails,
    enquiries: { new: newEnquiries },
    ordersPerDay: chart.keys.map((day) => ({ day, count: perDayMap.get(day) ?? 0 })),
    recentPending: recentPending.map(({ _count, ...order }) => ({
      ...order,
      itemCount: _count.items,
    })),
    topProducts,
    topProductDays: TOP_PRODUCT_DAYS,
    generatedAt: now,
  };
}
