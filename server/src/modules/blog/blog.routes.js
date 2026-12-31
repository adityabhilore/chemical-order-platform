// Public blog, mounted at /api/v1/blog. Only published posts.
import { Router } from 'express';
import { SLUG_PATTERN } from '@bhilore/shared/schemas/catalogue';
import { AppError } from '../../utils/AppError.js';
import * as service from './blog.service.js';

const router = Router();
const send = (res, data) => res.json({ success: true, data });

router.get('/', async (req, res) => {
  send(res, await service.listPublished(service.publicListQuery.parse(req.query)));
});

router.get('/:slug', async (req, res) => {
  const { slug } = req.params;
  if (!SLUG_PATTERN.test(slug) || slug.length > 120) {
    throw new AppError(404, 'This article is not available.', { code: 'NOT_FOUND' });
  }
  send(res, await service.getPublished(slug));
});

export default router;
