// /api/v1/admin/dashboard (ADMIN guard applied once in admin.routes.js).
import { Router } from 'express';
import * as controller from './dashboard.controller.js';

const router = Router();
router.get('/', controller.getDashboard);

export default router;
