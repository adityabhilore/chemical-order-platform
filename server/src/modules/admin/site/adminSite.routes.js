// Admin site content API, mounted at /api/v1/admin/site (ADMIN guard applied in admin.routes).
import { Router } from 'express';
import { contentPageSchema, siteSettingsSchema } from '@bhilore/shared/schemas/content';
import { assertFileStorageReady } from '../../../lib/fileStorage.js';
import { uploadSingleFile } from '../../../middleware/upload.js';
import { validateBody } from '../../../middleware/validate.js';
import * as service from '../../site/site.service.js';

const router = Router();
const send = (res, data) => res.json({ success: true, data });

const imageUpload = [
  (_req, _res, next) => {
    assertFileStorageReady();
    next();
  },
  uploadSingleFile('image'),
];

router.get('/', async (_req, res) => {
  send(res, { settings: await service.getSettings() });
});

router.patch('/', validateBody(siteSettingsSchema.partial()), async (req, res) => {
  send(res, { settings: await service.updateSettings(req.body, req.user.id) });
});

// POST/DELETE /logo and /hero-image
for (const which of service.IMAGE_ROUTES) {
  router.post(`/${which}`, imageUpload, async (req, res) => {
    send(res, { settings: await service.setImage(which, req.file, req.user.id) });
  });
  router.delete(`/${which}`, async (req, res) => {
    send(res, { settings: await service.removeImage(which, req.user.id) });
  });
}

router.get('/pages', async (_req, res) => {
  send(res, { pages: await service.listPages() });
});

router.get('/pages/:key', async (req, res) => {
  send(res, { page: await service.getPage(req.params.key) });
});

router.patch('/pages/:key', validateBody(contentPageSchema.partial()), async (req, res) => {
  send(res, { page: await service.updatePage(req.params.key, req.body) });
});

export default router;
