import { Router } from 'express';
import * as reader from '../controllers/readController.js';
import * as report from '../controllers/reportController.js';
import { requireAuth } from '../middleware/auth.js';
import { reportLimiter } from '../middleware/rateLimit.js';
import { validate } from '../middleware/validate.js';
import { createReportBody } from '../validators/admin.js';
import { bookIdParams } from '../validators/library.js';

const router = Router();

// Mounted at /books
router.get('/:bookId/read', requireAuth, validate({ params: bookIdParams }), reader.getReadInfo);
router.post(
  '/:bookId/report',
  requireAuth,
  reportLimiter,
  validate({ params: bookIdParams, body: createReportBody }),
  report.create,
);

export default router;
