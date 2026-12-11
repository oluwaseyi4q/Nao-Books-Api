import { Router } from 'express';
import * as auth from '../controllers/authController.js';
import { validate } from '../middleware/validate.js';
import { loginLimiter, registerLimiter } from '../middleware/rateLimit.js';
import { loginBody, registerBody } from '../validators/auth.js';

const router = Router();

router.post('/register', registerLimiter, validate({ body: registerBody }), auth.register);
router.post('/login', loginLimiter, validate({ body: loginBody }), auth.login);
router.post('/refresh', auth.refresh);
router.post('/logout', auth.logout);

export default router;
