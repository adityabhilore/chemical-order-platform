// Who is calling? Reads the access-token cookie and loads the user from the database.
// Loading the user on every request means blocking a user or changing a role takes
// effect immediately, not after their token expires.
import { ACCESS_COOKIE, clearAuthCookies } from '../lib/authCookies.js';
import { prisma } from '../lib/prisma.js';
import { TokenExpiredError, verifyAccessToken } from '../lib/tokens.js';
import { USER_WITH_PROFILE } from '../modules/auth/auth.serializers.js';
import { AppError } from '../utils/AppError.js';

const notLoggedIn = () =>
  new AppError(401, 'Please log in to continue.', { code: 'UNAUTHENTICATED' });

async function resolveUser(req, res) {
  const token = req.cookies?.[ACCESS_COOKIE];
  if (!token) return null;

  let claims;
  try {
    claims = verifyAccessToken(token);
  } catch (error) {
    if (error instanceof TokenExpiredError) {
      // The browser should call POST /auth/refresh and retry
      throw new AppError(401, 'Session expired.', { code: 'TOKEN_EXPIRED' });
    }
    clearAuthCookies(res); // tampered or signed with an old secret
    return null;
  }

  const user = await prisma.user.findUnique({
    where: { id: claims.userId },
    include: USER_WITH_PROFILE,
  });
  if (!user) return null;
  if (!user.isActive) {
    throw new AppError(403, 'This account has been disabled. Please contact us.', {
      code: 'ACCOUNT_DISABLED',
    });
  }
  return user;
}

/** Sets req.user when logged in, req.user = null for visitors. Never blocks. */
export async function optionalAuth(req, res, next) {
  req.user = await resolveUser(req, res);
  next();
}

/** Blocks visitors with 401. */
export async function requireAuth(req, res, next) {
  req.user = await resolveUser(req, res);
  if (!req.user) throw notLoggedIn();
  next();
}

/** Use after requireAuth: blocks users without one of the given roles with 403. */
export function requireRole(...roles) {
  return (req, _res, next) => {
    if (!req.user) throw notLoggedIn();
    if (!roles.includes(req.user.role)) {
      throw new AppError(403, 'You do not have access to this area.', { code: 'FORBIDDEN' });
    }
    next();
  };
}
