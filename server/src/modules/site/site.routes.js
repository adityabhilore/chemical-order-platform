// Public site content, mounted at /api/v1/site. No login needed (read-only).
import { Router } from 'express';
import * as service from './site.service.js';

const router = Router();
const send = (res, data) => res.json({ success: true, data });

/** Brand, contact details, home page text and the list of published pages. */
router.get('/', async (_req, res) => {
  send(res, await service.getPublicSite());
});

/** One published information page, e.g. /pages/privacy-policy. */
router.get('/pages/:slug', async (req, res) => {
  send(res, await service.getPublicPage(req.params.slug));
});

export default router;
