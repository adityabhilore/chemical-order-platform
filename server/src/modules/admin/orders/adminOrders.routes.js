// /api/v1/admin/orders: order requests for the team. The ADMIN guard is applied once in
// admin.routes.js, so these routes cannot be reached without it.
import { ORDER_NUMBER_PATTERN } from '@bhilore/shared/constants/account';
import {
  orderInternalNotesSchema,
  orderPricesSchema,
  orderStatusChangeSchema,
} from '@bhilore/shared/schemas/adminOrders';
import { Router } from 'express';
import { validateBody } from '../../../middleware/validate.js';
import { AppError } from '../../../utils/AppError.js';
import * as controller from './adminOrders.controller.js';

const router = Router();

router.param('orderNumber', (_req, _res, next, value) =>
  next(
    ORDER_NUMBER_PATTERN.test(value)
      ? undefined
      : new AppError(404, 'This order request was not found.', { code: 'NOT_FOUND' }),
  ),
);

router.get('/', controller.listOrders);
router.get('/:orderNumber', controller.getOrder);
router.post('/:orderNumber/status', validateBody(orderStatusChangeSchema), controller.changeStatus);
router.patch('/:orderNumber/prices', validateBody(orderPricesSchema), controller.updatePrices);
router.patch('/:orderNumber/notes', validateBody(orderInternalNotesSchema), controller.updateNotes);

export default router;
