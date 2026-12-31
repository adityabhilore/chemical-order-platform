// /api/v1/account: CUSTOMER only. Every query is limited to the logged-in customer.
import { addressSchema, profileSchema } from '@bhilore/shared/schemas/account';
import { Router } from 'express';
import { requireAuth, requireRole } from '../../middleware/auth.js';
import { checkUuidParam, validateBody } from '../../middleware/validate.js';
import * as controller from './account.controller.js';

const router = Router();
router.use(requireAuth, requireRole('CUSTOMER'));
router.param('id', checkUuidParam);

router.patch('/profile', validateBody(profileSchema), controller.updateProfile);

router.get('/addresses', controller.listAddresses);
router.post('/addresses', validateBody(addressSchema), controller.createAddress);
router.patch('/addresses/:id', validateBody(addressSchema), controller.updateAddress);
router.post('/addresses/:id/default', controller.makeDefaultAddress);
router.delete('/addresses/:id', controller.deleteAddress);

export default router;
