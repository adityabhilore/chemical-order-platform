// Request-level protections: rate limits and a cross-site request check.
import { rateLimit } from 'express-rate-limit';
import { env } from '../config/env.js';
import { AppError } from '../utils/AppError.js';

function limiter({ windowMs, limit, message, skipSuccessfulRequests = false }) {
  return rateLimit({
    windowMs,
    limit,
    skipSuccessfulRequests,
    standardHeaders: 'draft-8',
    legacyHeaders: false,
    handler: (_req, _res, next) => next(new AppError(429, message, { code: 'RATE_LIMITED' })),
  });
}

/** Failed logins per IP: stops password guessing. Successful logins don't count. */
export const loginLimiter = limiter({
  windowMs: 15 * 60 * 1000,
  limit: env.RATE_LIMIT_LOGIN_MAX,
  skipSuccessfulRequests: true,
  message: 'Too many failed login attempts. Please wait 15 minutes and try again.',
});

/** Failed password changes per IP: stops guessing the current password on an open session. */
export const passwordLimiter = limiter({
  windowMs: 15 * 60 * 1000,
  limit: env.RATE_LIMIT_LOGIN_MAX,
  skipSuccessfulRequests: true,
  message: 'Too many attempts. Please wait 15 minutes and try again.',
});

/** New accounts per IP per hour: stops mass fake sign-ups. */
export const registerLimiter = limiter({
  windowMs: 60 * 60 * 1000,
  limit: env.RATE_LIMIT_REGISTER_MAX,
  message: 'Too many accounts created from this network. Please try again later.',
});

/** "Email me a link" requests (forgot password, resend confirmation) per IP: stops email spam. */
export const emailLimiter = limiter({
  windowMs: 15 * 60 * 1000,
  limit: env.RATE_LIMIT_EMAIL_MAX,
  message: 'Too many email requests. Please wait 15 minutes and try again.',
});

/** Opening email links (confirm email, reset password) per IP. */
export const linkLimiter = limiter({
  windowMs: 15 * 60 * 1000,
  limit: env.RATE_LIMIT_LINK_MAX,
  message: 'Too many attempts. Please wait 15 minutes and try again.',
});

/** Order requests per IP per hour: a safety net against scripted spam. */
export const orderLimiter = limiter({
  windowMs: 60 * 60 * 1000,
  limit: env.RATE_LIMIT_ORDER_MAX,
  message: 'Too many order requests from this network. Please try again later or contact us.',
});

/** Contact / product enquiries per IP per hour: stops form spam (decision D-065). */
export const enquiryLimiter = limiter({
  windowMs: 60 * 60 * 1000,
  limit: env.RATE_LIMIT_ENQUIRY_MAX,
  message: 'Too many messages from this network. Please try again later, or call or WhatsApp us.',
});

/** Token refreshes per IP. */
export const refreshLimiter = limiter({
  windowMs: 15 * 60 * 1000,
  limit: env.RATE_LIMIT_REFRESH_MAX,
  message: 'Too many requests. Please try again shortly.',
});

/** All API requests per IP: a general safety net. */
export const apiLimiter = limiter({
  windowMs: 15 * 60 * 1000,
  limit: env.RATE_LIMIT_API_MAX,
  message: 'Too many requests. Please try again shortly.',
});

/** Website pages (each builds its preview tags from the database), per IP. */
export const pageLimiter = limiter({
  windowMs: 15 * 60 * 1000,
  limit: env.RATE_LIMIT_API_MAX,
  message: 'Too many requests. Please try again shortly.',
});

const UNSAFE_METHODS = new Set(['POST', 'PUT', 'PATCH', 'DELETE']);

/**
 * CSRF protection: a request that changes data and comes FROM A BROWSER on another
 * website is refused. Browsers always send the Origin header on such requests.
 * Tools like Postman send no Origin and are allowed (they cannot use a victim's cookies).
 */
export function sameOriginWrites(req, _res, next) {
  const origin = req.get('origin');
  if (UNSAFE_METHODS.has(req.method) && origin && !env.CLIENT_URL.includes(origin)) {
    throw new AppError(403, 'Request blocked: unknown origin.', { code: 'BAD_ORIGIN' });
  }
  next();
}
