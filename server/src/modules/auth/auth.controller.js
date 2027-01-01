// HTTP layer for /api/v1/auth: reads the request, calls the service, sets cookies.
import { clearAuthCookies, REFRESH_COOKIE, setAuthCookies } from '../../lib/authCookies.js';
import { toPublicUser } from './auth.serializers.js';
import * as authService from './auth.service.js';
import * as emailLinks from './emailLinks.service.js';

const requestMeta = (req) => ({ userAgent: req.get('user-agent'), ipAddress: req.ip });

// POST /auth/register (account saved first; the "confirm your email" email is sent after)
export async function register(req, res) {
  const { user, session } = await authService.registerCustomer(req.body, requestMeta(req));
  await emailLinks.sendVerificationEmail(user);
  setAuthCookies(res, session);
  res.status(201).json({ success: true, data: { user: toPublicUser(user) } });
}

// POST /auth/login
export async function login(req, res) {
  const { user, session } = await authService.login(req.body, requestMeta(req));
  setAuthCookies(res, session);
  res.json({ success: true, data: { user: toPublicUser(user) } });
}

// POST /auth/refresh
export async function refresh(req, res) {
  try {
    const { user, session } = await authService.refreshSession(
      req.cookies[REFRESH_COOKIE],
      requestMeta(req),
    );
    setAuthCookies(res, session);
    res.json({ success: true, data: { user: toPublicUser(user) } });
  } catch (error) {
    // A dead session leaves dead cookies behind: remove them (except during a tab race)
    if (error?.code !== 'REFRESH_CONFLICT') clearAuthCookies(res);
    throw error;
  }
}

// POST /auth/logout
export async function logout(req, res) {
  await authService.logout(req.cookies[REFRESH_COOKIE]);
  clearAuthCookies(res);
  res.status(204).end();
}

// GET /auth/me: the logged-in user, or null for visitors (no error, no console noise)
export function me(req, res) {
  res.json({ success: true, data: { user: toPublicUser(req.user) } });
}

// POST /auth/resend-verification (logged in)
export async function resendVerification(req, res) {
  await emailLinks.resendVerification(req.user);
  res.json({ success: true, data: { sent: true } });
}

// POST /auth/verify-email
export async function verifyEmail(req, res) {
  const result = await emailLinks.verifyEmail(req.body.token);
  res.json({ success: true, data: { verified: true, ...result } });
}

// POST /auth/forgot-password: the same answer whether or not the email exists
export async function forgotPassword(req, res) {
  await emailLinks.requestPasswordReset(req.body.email);
  res.json({
    success: true,
    data: { message: 'If an account exists for this email, a reset link is on its way.' },
  });
}

// POST /auth/change-password (logged in): other devices are logged out, this one stays in
export async function changePassword(req, res) {
  setAuthCookies(res, await authService.changePassword(req.user, req.body, requestMeta(req)));
  res.json({ success: true, data: { changed: true } });
}

// POST /auth/reset-password: every session is ended; the user logs in with the new password
export async function resetPassword(req, res) {
  await emailLinks.resetPassword(req.body.token, req.body.password);
  clearAuthCookies(res);
  res.json({ success: true, data: { reset: true } });
}
