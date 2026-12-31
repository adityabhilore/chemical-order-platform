// Central API router. Each feature module plugs its routes in here.
// Everything is served under /api/v1 (see app.js) so a future v2 can live alongside it.
import { Router } from 'express';
import accountRoutes from '../modules/account/account.routes.js';
import adminRoutes from '../modules/admin/admin.routes.js';
import authRoutes from '../modules/auth/auth.routes.js';
import blogRoutes from '../modules/blog/blog.routes.js';
import cartRoutes from '../modules/cart/cart.routes.js';
import enquiryRoutes from '../modules/enquiries/enquiries.routes.js';
import healthRoutes from '../modules/health/health.routes.js';
import orderRoutes from '../modules/orders/orders.routes.js';
import siteRoutes from '../modules/site/site.routes.js';
import storefrontRoutes from '../modules/storefront/storefront.routes.js';

const router = Router();

router.use('/health', healthRoutes);
router.use('/auth', authRoutes);
router.use('/catalogue', storefrontRoutes); // public, read-only (no private fields)
router.use('/site', siteRoutes); // public: brand, contact details, published pages
router.use('/blog', blogRoutes); // public: published articles
router.use('/enquiries', enquiryRoutes); // public: contact + product enquiries
router.use('/account', accountRoutes); // CUSTOMER: profile + address book
router.use('/cart', cartRoutes); // CUSTOMER: saved cart
router.use('/orders', orderRoutes); // CUSTOMER: own order requests
router.use('/admin', adminRoutes); // ADMIN-only (guard inside)

export default router;
