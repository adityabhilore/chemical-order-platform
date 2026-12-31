// Admin Panel: customer accounts (Phase 7, decision D-059).
// Admins can look customers up and block / unblock them. They cannot edit a customer's
// details (the customer owns them) and never see passwords.
import { listQuerySchema, paginate } from '../../../lib/listQuery.js';
import { prisma } from '../../../lib/prisma.js';
import { AppError } from '../../../utils/AppError.js';

export { listQuerySchema as customerListQuerySchema };

const notFound = () => new AppError(404, 'This customer was not found.', { code: 'NOT_FOUND' });

const SUMMARY_SELECT = {
  id: true,
  name: true,
  email: true,
  phone: true,
  isActive: true,
  emailVerifiedAt: true,
  lastLoginAt: true,
  createdAt: true,
  customerProfile: { select: { companyName: true, gstin: true } },
  _count: { select: { orders: true } },
  orders: { select: { createdAt: true }, orderBy: { createdAt: 'desc' }, take: 1 },
};

function summarise({ orders, _count, ...customer }) {
  return { ...customer, orderCount: _count.orders, lastOrderAt: orders[0]?.createdAt ?? null };
}

/** GET /admin/customers: newest first. ?status=active|inactive|all, ?q= name, email, company, mobile, GSTIN */
export async function listCustomers({ q, status, page, pageSize }) {
  const digits = q?.replace(/\D/g, '');
  const where = {
    role: 'CUSTOMER',
    ...(status === 'active' && { isActive: true }),
    ...(status === 'inactive' && { isActive: false }),
    ...(q && {
      OR: [
        { name: { contains: q, mode: 'insensitive' } },
        { email: { contains: q, mode: 'insensitive' } },
        ...(digits ? [{ phone: { contains: digits } }] : []),
        { customerProfile: { companyName: { contains: q, mode: 'insensitive' } } },
        { customerProfile: { gstin: { contains: q.toUpperCase() } } },
      ],
    }),
  };
  const result = await paginate(prisma.user, {
    where,
    orderBy: [{ createdAt: 'desc' }],
    select: SUMMARY_SELECT,
    page,
    pageSize,
  });
  return { ...result, items: result.items.map(summarise) };
}

/** GET /admin/customers/:id: profile, address book and order requests by status. */
export async function getCustomer(id) {
  const customer = await prisma.user.findFirst({
    where: { id, role: 'CUSTOMER' },
    select: {
      ...SUMMARY_SELECT,
      addresses: {
        orderBy: [{ isDefault: 'desc' }, { createdAt: 'asc' }],
        select: {
          id: true,
          label: true,
          contactName: true,
          phone: true,
          line1: true,
          line2: true,
          city: true,
          state: true,
          pincode: true,
          country: true,
          isDefault: true,
        },
      },
    },
  });
  if (!customer) throw notFound();
  const byStatus = await prisma.order.groupBy({
    by: ['status'],
    where: { userId: id },
    _count: { _all: true },
  });
  return {
    ...summarise(customer),
    addresses: customer.addresses,
    ordersByStatus: Object.fromEntries(byStatus.map((row) => [row.status, row._count._all])),
  };
}

/**
 * PATCH /admin/customers/:id/status. Blocking logs the customer out everywhere at once:
 * every request checks isActive, and all their sessions are revoked. Their orders stay.
 */
export async function setAccess(id, { isActive }) {
  const customer = await prisma.user.findFirst({
    where: { id, role: 'CUSTOMER' },
    select: { id: true },
  });
  if (!customer) throw notFound();
  await prisma.$transaction(async (tx) => {
    await tx.user.update({ where: { id }, data: { isActive } });
    if (!isActive) {
      await tx.refreshToken.updateMany({
        where: { userId: id, revokedAt: null },
        data: { revokedAt: new Date() },
      });
    }
  });
  return getCustomer(id);
}
