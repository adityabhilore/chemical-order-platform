import {
  forgotPasswordSchema,
  resetPasswordSchema,
  verifyEmailSchema,
} from '@bhilore/shared/schemas/account';
import { changePasswordSchema, loginSchema, registerSchema } from '@bhilore/shared/schemas/auth';
import { Router } from 'express';
import { optionalAuth, requireAuth } from '../../middleware/auth.js';
import {
  emailLimiter,
  linkLimiter,
  loginLimiter,
  passwordLimiter,
  refreshLimiter,
  registerLimiter,
} from '../../middleware/security.js';
import { validateBody } from '../../middleware/validate.js';
import * as controller from './auth.controller.js';

const router = Router();

router.post('/register', registerLimiter, validateBody(registerSchema), controller.register);
router.post('/login', loginLimiter, validateBody(loginSchema), controller.login);
router.post('/refresh', refreshLimiter, controller.refresh);
router.post('/logout', controller.logout);
router.get('/me', optionalAuth, controller.me);
router.post(
  '/change-password',
  requireAuth,
  passwordLimiter,
  validateBody(changePasswordSchema),
  controller.changePassword,
);

// Email links (Phase 6, decisions D-053 and D-054)
router.post('/resend-verification', emailLimiter, requireAuth, controller.resendVerification);
router.post('/verify-email', linkLimiter, validateBody(verifyEmailSchema), controller.verifyEmail);
router.post(
  '/forgot-password',
  emailLimiter,
  validateBody(forgotPasswordSchema),
  controller.forgotPassword,
);
router.post(
  '/reset-password',
  linkLimiter,
  validateBody(resetPasswordSchema),
  controller.resetPassword,
);

export default router;
