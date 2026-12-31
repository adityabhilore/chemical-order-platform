// Public catalogue API, mounted at /api/v1/catalogue. No login needed (read-only).
import { Router } from 'express';
import { SLUG_PATTERN } from '@bhilore/shared/schemas/catalogue';
import { AppError } from '../../utils/AppError.js';
import * as service from './storefront.service.js';

const router = Router();

const send = (res, data) => res.json({ success: true, data });

/** Filter choices (categories tree, brands, grades) with product counts. */
router.get('/filters', async (_req, res) => {
  send(res, await service.getFilters());
});

/** Product cards: ?q=&category=&brand=&grade=&availability=&price=shown|quote&featured=true&sort=&page= */
router.get('/products', async (req, res) => {
  send(res, await service.listProducts(service.productQuerySchema.parse(req.query)));
});

/** One product page by its web address. */
router.get('/products/:slug', async (req, res) => {
  const { slug } = req.params;
  if (!SLUG_PATTERN.test(slug) || slug.length > 120) {
    throw new AppError(404, 'This product is not available.', { code: 'NOT_FOUND' });
  }
  send(res, await service.getProduct(slug));
});

export default router;
