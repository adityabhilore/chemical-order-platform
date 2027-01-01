// One-time email links: "confirm your email" (D-053) and "reset your password" (D-054).
//
// The link holds a long random secret. Only its SHA-256 hash is stored (like refresh
// tokens), so someone reading the database cannot use the links. Each link works once
// and expires. Answers never reveal whether an email address has an account.
import { env } from '../../config/env.js';
import { mailer } from '../../lib/mailer.js';
import { prisma } from '../../lib/prisma.js';
import { generateRefreshToken as generateSecret, hashToken } from '../../lib/tokens.js';
import { AppError } from '../../utils/AppError.js';
import { hashPassword } from '../../utils/password.js';
import { queueAccountEmail, refreshEmailBrand } from '../notifications/notifications.service.js';
import * as templates from '../notifications/templates.js';
import { USER_WITH_PROFILE } from './auth.serializers.js';

export const VERIFY_LINK_HOURS = 24;
export const RESET_LINK_MINUTES = 30;
const RESEND_WAIT_MS = 60_000; // one email per minute per account

const linkProblem = (message, code) =>
  new AppError(400, message, { code, details: [{ field: 'token', message }] });

/** Says honestly that no email went out, instead of letting people wait for one. */
const emailUnavailable = (message) => new AppError(503, message, { code: 'EMAIL_UNAVAILABLE' });

/** Replaces any unused link of this type with a new one. Returns the raw secret. */
async function issueToken(userId, type, lifetimeMs) {
  const secret = generateSecret();
  await prisma.$transaction([
    prisma.userToken.deleteMany({ where: { userId, type, usedAt: null } }),
    prisma.userToken.create({
      data: {
        userId,
        type,
        tokenHash: hashToken(secret),
        expiresAt: new Date(Date.now() + lifetimeMs),
      },
    }),
  ]);
  return secret;
}

async function sentRecently(userId, type) {
  const last = await prisma.userToken.findFirst({
    where: { userId, type },
    orderBy: { createdAt: 'desc' },
    select: { createdAt: true },
  });
  return Boolean(last && Date.now() - last.createdAt.getTime() < RESEND_WAIT_MS);
}

/** Finds a usable link or throws a clear "invalid / used / expired" error. */
async function findUsableToken(secret, type) {
  const token = await prisma.userToken.findUnique({
    where: { tokenHash: hashToken(secret) },
    include: { user: true },
  });
  if (!token || token.type !== type || !token.user.isActive) {
    throw linkProblem('This link is not valid. Please ask for a new one.', 'LINK_INVALID');
  }
  if (token.usedAt) {
    throw linkProblem('This link was already used. Please ask for a new one.', 'LINK_USED');
  }
  if (token.expiresAt <= new Date()) {
    throw linkProblem('This link has expired. Please ask for a new one.', 'LINK_EXPIRED');
  }
  return token;
}

// ---------------------------------------------------------------------
// Confirm email
// ---------------------------------------------------------------------

/** Sends in the background; with `wait: true` it waits and returns whether it was sent. */
export async function sendVerificationEmail(user, { wait = false } = {}) {
  const secret = await issueToken(user.id, 'EMAIL_VERIFICATION', VERIFY_LINK_HOURS * 3600_000);
  await refreshEmailBrand();
  return queueAccountEmail({
    wait,
    type: 'ACCOUNT_EMAIL_VERIFICATION',
    to: user.email,
    content: templates.verifyEmail({
      name: user.name,
      url: `${env.siteUrl}/verify-email?token=${secret}`,
      hours: VERIFY_LINK_HOURS,
    }),
  });
}

/** POST /auth/resend-verification (logged in). */
export async function resendVerification(user) {
  if (user.emailVerifiedAt) {
    throw new AppError(409, 'Your email is already confirmed.', { code: 'ALREADY_VERIFIED' });
  }
  if (await sentRecently(user.id, 'EMAIL_VERIFICATION')) {
    throw new AppError(429, 'Please wait a minute before asking for another email.', {
      code: 'RATE_LIMITED',
    });
  }
  if (!(await sendVerificationEmail(user, { wait: true }))) {
    throw emailUnavailable(
      'We could not send the email right now. Please try again later or contact us.',
    );
  }
}

/** POST /auth/verify-email. Works without being logged in (link opened on another device). */
export async function verifyEmail(secret) {
  const token = await prisma.userToken.findUnique({
    where: { tokenHash: hashToken(secret) },
    include: { user: true },
  });
  // A second click on the same link after success is not an error for the customer
  if (token?.type === 'EMAIL_VERIFICATION' && token.usedAt && token.user.emailVerifiedAt) {
    return { alreadyVerified: true };
  }
  const usable = await findUsableToken(secret, 'EMAIL_VERIFICATION');
  const now = new Date();
  await prisma.$transaction([
    prisma.userToken.update({ where: { id: usable.id }, data: { usedAt: now } }),
    prisma.user.update({
      where: { id: usable.userId },
      data: { emailVerifiedAt: usable.user.emailVerifiedAt ?? now },
    }),
  ]);
  return { alreadyVerified: false };
}

// ---------------------------------------------------------------------
// Reset password
// ---------------------------------------------------------------------

/**
 * POST /auth/forgot-password. Same answer whether or not the email has an account, also when
 * email is not set up (then everyone is told that no link can be sent).
 */
export async function requestPasswordReset(email) {
  await sendPasswordReset(email);
  if (!mailer.isConfigured()) {
    throw emailUnavailable(
      'We cannot send emails right now. Please contact us to get back into your account.',
    );
  }
}

async function sendPasswordReset(email) {
  const user = await prisma.user.findUnique({ where: { email } });
  if (!user || !user.isActive) return;
  if (await sentRecently(user.id, 'PASSWORD_RESET')) return; // quietly: no email flood
  const secret = await issueToken(user.id, 'PASSWORD_RESET', RESET_LINK_MINUTES * 60_000);
  await refreshEmailBrand();
  await queueAccountEmail({
    type: 'ACCOUNT_PASSWORD_RESET',
    to: user.email,
    content: templates.passwordReset({
      name: user.name,
      url: `${env.siteUrl}/reset-password?token=${secret}`,
      minutes: RESET_LINK_MINUTES,
    }),
  });
}

/**
 * POST /auth/reset-password: sets the new password, logs the account out everywhere
 * (all sessions revoked) and, because the link proves the inbox is theirs, confirms
 * the email address too.
 */
export async function resetPassword(secret, password) {
  const token = await findUsableToken(secret, 'PASSWORD_RESET');
  const passwordHash = await hashPassword(password);
  const now = new Date();
  await prisma.$transaction(async (tx) => {
    // Only one request can use the link, even if two arrive at the same moment
    const { count } = await tx.userToken.updateMany({
      where: { id: token.id, usedAt: null },
      data: { usedAt: now },
    });
    if (count === 0) {
      throw linkProblem('This link was already used. Please ask for a new one.', 'LINK_USED');
    }
    await tx.user.update({
      where: { id: token.userId },
      data: { passwordHash, emailVerifiedAt: token.user.emailVerifiedAt ?? now },
    });
    await tx.refreshToken.updateMany({
      where: { userId: token.userId, revokedAt: null },
      data: { revokedAt: now },
    });
    await tx.userToken.updateMany({
      where: { userId: token.userId, type: 'PASSWORD_RESET', usedAt: null },
      data: { usedAt: now },
    });
  });
  return prisma.user.findUnique({ where: { id: token.userId }, include: USER_WITH_PROFILE });
}
