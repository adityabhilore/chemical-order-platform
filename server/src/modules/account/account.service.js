// The customer's own details and address book (decision D-050).
// Every query is limited to the logged-in user (userId), so one customer can never
// read or change another customer's addresses.
import { ACCOUNT_LIMITS } from '@bhilore/shared/constants/account';
import { prisma } from '../../lib/prisma.js';
import { AppError } from '../../utils/AppError.js';
import { USER_WITH_PROFILE } from '../auth/auth.serializers.js';

export const ADDRESS_SELECT = {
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
};

const ADDRESS_ORDER = [{ isDefault: 'desc' }, { createdAt: 'asc' }];

const addressNotFound = () =>
  new AppError(404, 'This address was not found.', { code: 'NOT_FOUND' });

/** PATCH /account/profile: name, mobile, company name and GSTIN (not the email). */
export async function updateProfile(userId, { name, phone, companyName, gstin }) {
  return prisma.user.update({
    where: { id: userId },
    data: {
      name,
      phone,
      customerProfile: {
        upsert: {
          create: { companyName, gstin: gstin ?? null },
          update: { companyName, gstin: gstin ?? null },
        },
      },
    },
    include: USER_WITH_PROFILE,
  });
}

export function listAddresses(userId) {
  return prisma.address.findMany({
    where: { userId },
    select: ADDRESS_SELECT,
    orderBy: ADDRESS_ORDER,
  });
}

async function findOwnAddress(tx, userId, id) {
  const address = await tx.address.findFirst({ where: { id, userId }, select: ADDRESS_SELECT });
  if (!address) throw addressNotFound();
  return address;
}

/** The first address, or one marked default, becomes THE default (only one at a time). */
export async function createAddress(userId, { isDefault, ...data }) {
  return prisma.$transaction(async (tx) => {
    const count = await tx.address.count({ where: { userId } });
    if (count >= ACCOUNT_LIMITS.maxAddresses) {
      throw new AppError(
        400,
        `You can save up to ${ACCOUNT_LIMITS.maxAddresses} addresses. Delete one you no longer use.`,
        {
          code: 'LIMIT_REACHED',
        },
      );
    }
    const makeDefault = count === 0 || Boolean(isDefault);
    if (makeDefault) {
      await tx.address.updateMany({
        where: { userId, isDefault: true },
        data: { isDefault: false },
      });
    }
    return tx.address.create({
      data: {
        ...data,
        line2: data.line2 ?? null,
        label: data.label ?? null,
        userId,
        isDefault: makeDefault,
      },
      select: ADDRESS_SELECT,
    });
  });
}

/** Editing never removes the default mark (use another address's "Make default"). */
export async function updateAddress(userId, id, { isDefault, ...data }) {
  return prisma.$transaction(async (tx) => {
    const current = await findOwnAddress(tx, userId, id);
    if (isDefault && !current.isDefault) {
      await tx.address.updateMany({
        where: { userId, isDefault: true },
        data: { isDefault: false },
      });
    }
    return tx.address.update({
      where: { id },
      data: {
        ...data,
        line2: data.line2 ?? null,
        label: data.label ?? null,
        isDefault: current.isDefault || Boolean(isDefault),
      },
      select: ADDRESS_SELECT,
    });
  });
}

export async function makeDefaultAddress(userId, id) {
  return prisma.$transaction(async (tx) => {
    await findOwnAddress(tx, userId, id);
    await tx.address.updateMany({ where: { userId, isDefault: true }, data: { isDefault: false } });
    return tx.address.update({ where: { id }, data: { isDefault: true }, select: ADDRESS_SELECT });
  });
}

/** Old order requests keep their own copy of the address, so deleting is always safe. */
export async function deleteAddress(userId, id) {
  await prisma.$transaction(async (tx) => {
    const current = await findOwnAddress(tx, userId, id);
    await tx.address.delete({ where: { id } });
    if (current.isDefault) {
      const next = await tx.address.findFirst({ where: { userId }, orderBy: { createdAt: 'asc' } });
      if (next) await tx.address.update({ where: { id: next.id }, data: { isDefault: true } });
    }
  });
}
