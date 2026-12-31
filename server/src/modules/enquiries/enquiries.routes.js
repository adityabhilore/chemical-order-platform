// Public enquiry form, mounted at /api/v1/enquiries. No login needed.
import { Router } from 'express';
import { enquirySchema } from '@bhilore/shared/schemas/content';
import { enquiryLimiter } from '../../middleware/security.js';
import { validateBody } from '../../middleware/validate.js';
import * as service from './enquiries.service.js';

const router = Router();

router.post('/', enquiryLimiter, validateBody(enquirySchema), async (req, res) => {
  res.status(201).json({ success: true, data: await service.createEnquiry(req.body) });
});

export default router;
