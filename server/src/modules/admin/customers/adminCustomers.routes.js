// /api/v1/admin/customers (ADMIN guard applied once in admin.routes.js).
import { customerAccessSchema } from '@bhilore/shared/schemas/adminOrders';
import { Router } from 'express';
import { checkUuidParam, validateBody } from '../../../middleware/validate.js';
import * as controller from './adminCustomers.controller.js';

const router = Router();
router.param('id', checkUuidParam);

router.get('/', controller.listCustomers);
router.get('/:id', controller.getCustomer);
router.patch('/:id/status', validateBody(customerAccessSchema), controller.setAccess);

export default router;
