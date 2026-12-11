import { Router } from 'express';
import { AUTHOR_AGREEMENT } from '../content/authorAgreement.js';
import { discoverLimiter } from '../middleware/rateLimit.js';
import adminRoutes from './admin.js';
import authRoutes from './auth.js';
import catalogRoutes from './catalog.js';
import discoverRoutes from './discover.js';
import libraryRoutes from './library.js';
import meRoutes from './me.js';
import readerRoutes from './reader.js';
import writerRoutes from './writer.js';

const router = Router();

router.get('/agreement', (req, res) => res.json({ data: AUTHOR_AGREEMENT }));

router.use('/auth', authRoutes);
router.use('/me', meRoutes);
router.use('/library', libraryRoutes);
router.use('/discover', discoverLimiter, discoverRoutes);
router.use('/writer', writerRoutes);
router.use('/admin', adminRoutes);
router.use('/books', readerRoutes); // GET /books/:bookId/read, POST /books/:bookId/report
router.use('/', catalogRoutes);

export default router;
