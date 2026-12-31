// Admin blog API, mounted at /api/v1/admin/blog (ADMIN guard applied in admin.routes).
import { Router } from 'express';
import { blogPostSchema, blogStatusSchema } from '@bhilore/shared/schemas/content';
import { assertFileStorageReady } from '../../../lib/fileStorage.js';
import { uploadSingleFile } from '../../../middleware/upload.js';
import { checkUuidParam, validateBody } from '../../../middleware/validate.js';
import * as service from '../../blog/blog.service.js';

const router = Router();
router.param('id', checkUuidParam);
const send = (res, data, status = 200) => res.status(status).json({ success: true, data });

const imageUpload = [
  (_req, _res, next) => {
    assertFileStorageReady();
    next();
  },
  uploadSingleFile('image'),
];

router.get('/', async (req, res) => {
  send(res, await service.listPosts(service.adminListQuery.parse(req.query)));
});
router.post('/', validateBody(blogPostSchema), async (req, res) => {
  send(res, { post: await service.createPost(req.body, req.user.id) }, 201);
});
router.get('/:id', async (req, res) => {
  send(res, { post: await service.getPost(req.params.id) });
});
router.patch('/:id', validateBody(blogPostSchema.partial()), async (req, res) => {
  send(res, { post: await service.updatePost(req.params.id, req.body) });
});
router.patch('/:id/status', validateBody(blogStatusSchema), async (req, res) => {
  send(res, { post: await service.setStatus(req.params.id, req.body) });
});
router.delete('/:id', async (req, res) => {
  await service.deletePost(req.params.id);
  send(res, { deleted: true });
});
router.post('/:id/cover', imageUpload, async (req, res) => {
  send(res, { post: await service.setCover(req.params.id, req.file) });
});
router.delete('/:id/cover', async (req, res) => {
  send(res, { post: await service.removeCover(req.params.id) });
});

export default router;
