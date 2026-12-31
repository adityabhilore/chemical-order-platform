// /api/v1/cart: CUSTOMER only (decision D-049). Admins do not have a cart.
import { cartAddSchema, cartQuantitySchema } from '@bhilore/shared/schemas/account';
import { Router } from 'express';
import { requireAuth, requireRole } from '../../middleware/auth.js';
import { checkUuidParam, validateBody } from '../../middleware/validate.js';
import * as controller from './cart.controller.js';

const router = Router();
router.use(requireAuth, requireRole('CUSTOMER'));
router.param('variantId', checkUuidParam);

router.get('/', controller.getCart);
router.post('/items', validateBody(cartAddSchema), controller.addItem);
router.patch('/items/:variantId', validateBody(cartQuantitySchema), controller.setQuantity);
router.delete('/items/:variantId', controller.removeItem);
router.delete('/', controller.clearCart);

export default router;
