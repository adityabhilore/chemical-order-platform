// Business logic for accounts and sessions. Controllers stay thin; all rules live here.
import { randomUUID } from 'node:crypto';
import { prisma } from '../../lib/prisma.js';
import {
  generateRefreshToken,
  hashToken,
  refreshTokenExpiry,
  signAccessToken,
} from '../../lib/tokens.js';
import { AppError } from '../../utils/AppError.js';
import { hashPassword, verifyPassword } from '../../utils/password.js';
import { USER_WITH_PROFILE } from './auth.serializers.js';

// If a refresh token is presented again within this window after being rotated, it is
// almost certainly two browser tabs refreshing at the same moment, not an attacker.
const ROTATION_GRACE_MS = 30_000;

// A real bcrypt hash of a random string: checked when the email does not exist, so the
// response takes the same time either way (attackers cannot detect which emails exist).
const DUMMY_HASH_PROMISE = hashPassword(randomUUID());

const invalidCredentials = () =>
  new AppError(401, 'Invalid email or password.', { code: 'INVALID_CREDENTIALS' });

/** Creates a session: a new refresh-token row + both tokens. */
async function startSession(user, meta, familyId = randomUUID(), db = prisma) {
  const refreshToken = generateRefreshToken();
  const refreshExpiresAt = refreshTokenExpiry();
  await db.refreshToken.create({
    data: {
      userId: user.id,
      tokenHash: hashToken(refreshToken),
      familyId,
      expiresAt: refreshExpiresAt,
      userAgent: meta.userAgent?.slice(0, 500),
      ipAddress: meta.ipAddress,
    },
  });
  return { accessToken: signAccessToken(user), refreshToken, refreshExpiresAt };
}

/** Registers a CUSTOMER (decision D-002: can order immediately) and logs them in. */
export async function registerCustomer(input, meta) {
  const passwordHash = await hashPassword(input.password);

  try {
    return await prisma.$transaction(async (tx) => {
      const user = await tx.user.create({
        data: {
          email: input.email,
          name: input.name,
          phone: input.phone,
          role: 'CUSTOMER',
          passwordHash,
          customerProfile: {
            create: { companyName: input.companyName, gstin: input.gstin ?? null },
          },
        },
        include: USER_WITH_PROFILE,
      });
      const session = await startSession(user, meta, undefined, tx);
      return { user, session };
    });
  } catch (error) {
    if (error?.code === 'P2002') {
      throw new AppError(409, 'An account with this email already exists. Please log in.', {
        code: 'EMAIL_TAKEN',
        details: [{ field: 'email', message: 'An account with this email already exists' }],
      });
    }
    throw error;
  }
}

export async function login({ email, password }, meta) {
  const user = await prisma.user.findUnique({ where: { email }, include: USER_WITH_PROFILE });

  if (!user) {
    await verifyPassword(password, await DUMMY_HASH_PROMISE); // equal timing
    throw invalidCredentials();
  }
  if (!(await verifyPassword(password, user.passwordHash))) throw invalidCredentials();
  if (!user.isActive) {
    throw new AppError(403, 'This account has been disabled. Please contact us.', {
      code: 'ACCOUNT_DISABLED',
    });
  }

  const [session] = await Promise.all([
    startSession(user, meta),
    prisma.user.update({ where: { id: user.id }, data: { lastLoginAt: new Date() } }),
  ]);
  return { user, session };
}

/**
 * Exchanges a refresh token for a new pair ("rotation"). A refresh token works ONCE.
 * If an already-used token is presented again later, someone copied it: we revoke the
 * whole session family, which logs out both the thief and the real user.
 */
export async function refreshSession(rawToken, meta) {
  if (!rawToken) throw new AppError(401, 'Not logged in.', { code: 'NO_SESSION' });

  const now = new Date();
  const stored = await prisma.refreshToken.findUnique({
    where: { tokenHash: hashToken(rawToken) },
    include: { user: { include: USER_WITH_PROFILE } },
  });
  if (!stored) throw new AppError(401, 'Session not found.', { code: 'NO_SESSION' });

  if (stored.revokedAt) {
    // A genuine two-tab race: the token was rotated moments ago AND its session still has
    // a live successor. After logout or theft detection there is no live token, so no grace.
    if (now - stored.revokedAt < ROTATION_GRACE_MS) {
      const liveSuccessors = await prisma.refreshToken.count({
        where: { familyId: stored.familyId, revokedAt: null, expiresAt: { gt: now } },
      });
      if (liveSuccessors > 0) {
        throw new AppError(409, 'Session was just refreshed.', { code: 'REFRESH_CONFLICT' });
      }
    }
    await revokeFamily(stored.familyId);
    throw new AppError(401, 'Session expired. Please log in again.', { code: 'SESSION_REVOKED' });
  }
  if (stored.expiresAt <= now) {
    throw new AppError(401, 'Session expired. Please log in again.', { code: 'SESSION_EXPIRED' });
  }
  if (!stored.user.isActive) {
    await revokeFamily(stored.familyId);
    throw new AppError(403, 'This account has been disabled. Please contact us.', {
      code: 'ACCOUNT_DISABLED',
    });
  }

  return prisma.$transaction(async (tx) => {
    // Only succeeds for ONE request even if two arrive at the same instant
    const { count } = await tx.refreshToken.updateMany({
      where: { id: stored.id, revokedAt: null },
      data: { revokedAt: now },
    });
    if (count === 0) {
      throw new AppError(409, 'Session was just refreshed.', { code: 'REFRESH_CONFLICT' });
    }
    const session = await startSession(stored.user, meta, stored.familyId, tx);
    return { user: stored.user, session };
  });
}

export async function logout(rawToken) {
  if (!rawToken) return;
  await prisma.refreshToken.updateMany({
    where: { tokenHash: hashToken(rawToken), revokedAt: null },
    data: { revokedAt: new Date() },
  });
}

/**
 * Changes the password of the logged-in user. Every session ends (someone else may be using
 * the old password), unused reset links stop working, and a new session keeps this device
 * logged in. Returns that session.
 */
export async function changePassword(user, { currentPassword, newPassword }, meta) {
  const wrongPassword = (message) =>
    new AppError(400, message, {
      code: 'WRONG_PASSWORD',
      details: [{ field: 'currentPassword', message }],
    });
  if (!(await verifyPassword(currentPassword, user.passwordHash))) {
    throw wrongPassword('This is not your current password');
  }
  const passwordHash = await hashPassword(newPassword);
  const now = new Date();
  return prisma.$transaction(async (tx) => {
    // Only when the password is still the one just checked (two changes at the same moment)
    const { count } = await tx.user.updateMany({
      where: { id: user.id, passwordHash: user.passwordHash },
      data: { passwordHash },
    });
    if (count === 0) throw wrongPassword('Your password was just changed. Please try again');
    await tx.refreshToken.updateMany({
      where: { userId: user.id, revokedAt: null },
      data: { revokedAt: now },
    });
    await tx.userToken.updateMany({
      where: { userId: user.id, type: 'PASSWORD_RESET', usedAt: null },
      data: { usedAt: now },
    });
    return startSession(user, meta, undefined, tx);
  });
}

async function revokeFamily(familyId) {
  await prisma.refreshToken.updateMany({
    where: { familyId, revokedAt: null },
    data: { revokedAt: new Date() },
  });
}
