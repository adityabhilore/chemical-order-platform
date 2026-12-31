// Admin enquiries API, mounted at /api/v1/admin/enquiries (ADMIN guard applied in admin.routes).
import { Router } from 'express';
import { enquiryUpdateSchema } from '@bhilore/shared/schemas/content';
import { checkUuidParam, validateBody } from '../../../middleware/validate.js';
import * as service from '../../enquiries/enquiries.service.js';

const router = Router();
router.param('id', checkUuidParam);
const send = (res, data) => res.json({ success: true, data });

router.get('/', async (req, res) => {
  send(res, await service.listEnquiries(service.adminListQuery.parse(req.query)));
});
router.get('/:id', async (req, res) => {
  send(res, { enquiry: await service.getEnquiry(req.params.id) });
});
router.patch('/:id', validateBody(enquiryUpdateSchema), async (req, res) => {
  send(res, { enquiry: await service.updateEnquiry(req.params.id, req.body) });
});

export default router;
