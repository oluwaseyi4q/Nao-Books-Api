import { Router } from 'express';
import * as me from '../controllers/meController.js';
import { requireAuth } from '../middleware/auth.js';
import { validate } from '../middleware/validate.js';
import { updateMeBody } from '../validators/auth.js';

const router = Router();

router.use(requireAuth);
router.get('/', me.getMe);
router.patch('/', validate({ body: updateMeBody }), me.updateMe);

export default router;
