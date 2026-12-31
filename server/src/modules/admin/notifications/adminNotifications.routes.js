// /api/v1/admin/notifications (ADMIN guard applied once in admin.routes.js).
import { Router } from 'express';
import { checkUuidParam } from '../../../middleware/validate.js';
import * as controller from './adminNotifications.controller.js';

const router = Router();
router.param('id', checkUuidParam);

router.get('/', controller.listNotifications);
router.post('/:id/retry', controller.retryNotification);

export default router;
