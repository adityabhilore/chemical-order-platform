// Everything under /api/v1/admin requires a logged-in ADMIN. The guard is applied
// once here, so no admin route can be added without it.
import { Router } from 'express';
import { requireAuth, requireRole } from '../../middleware/auth.js';
import blogRoutes from './blog/adminBlog.routes.js';
import catalogueRoutes from '../catalogue/catalogue.routes.js';
import customerRoutes from './customers/adminCustomers.routes.js';
import dashboardRoutes from './dashboard/dashboard.routes.js';
import enquiryRoutes from './enquiries/adminEnquiries.routes.js';
import notificationRoutes from './notifications/adminNotifications.routes.js';
import orderRoutes from './orders/adminOrders.routes.js';
import siteRoutes from './site/adminSite.routes.js';

const router = Router();

router.use(requireAuth, requireRole('ADMIN'));

/** Lets the admin app confirm the session is an ADMIN one. */
router.get('/session', (req, res) => {
  res.json({ success: true, data: { role: req.user.role } });
});

// Phase 4: catalogue (masters, products, variants, supplier offers, images, documents)
router.use(catalogueRoutes);

// Phase 7: dashboard, order requests, customers, notification log
router.use('/dashboard', dashboardRoutes);
router.use('/orders', orderRoutes);
router.use('/customers', customerRoutes);
router.use('/notifications', notificationRoutes);

// Phase 8: site content (settings + information pages), blog, enquiries
router.use('/site', siteRoutes);
router.use('/blog', blogRoutes);
router.use('/enquiries', enquiryRoutes);

export default router;
