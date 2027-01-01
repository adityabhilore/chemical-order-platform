// /api/v1/orders: CUSTOMER only. Admin order management comes in Phase 7 (/admin/orders).
import { ORDER_NUMBER_PATTERN } from '@bhilore/shared/constants/account';
import { cancelOrderSchema, placeOrderSchema } from '@bhilore/shared/schemas/account';
import { Router } from 'express';
import { requireAuth, requireRole } from '../../middleware/auth.js';
import { orderLimiter } from '../../middleware/security.js';
import { validateBody } from '../../middleware/validate.js';
import { AppError } from '../../utils/AppError.js';
import * as controller from './orders.controller.js';

const router = Router();
router.use(requireAuth, requireRole('CUSTOMER'));
router.param('orderNumber', (_req, _res, next, value) =>
  next(
    ORDER_NUMBER_PATTERN.test(value)
      ? undefined
      : new AppError(404, 'This order request was not found.', { code: 'NOT_FOUND' }),
  ),
);

router.post('/', orderLimiter, validateBody(placeOrderSchema), controller.placeOrder);
router.get('/', controller.listOrders);
router.get('/:orderNumber', controller.getOrder);
router.post('/:orderNumber/cancel', validateBody(cancelOrderSchema), controller.cancelOrder);
router.post('/:orderNumber/reorder', controller.reorder);

export default router;
