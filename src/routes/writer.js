import { Router } from 'express';
import * as writer from '../controllers/writerController.js';
import { requireAuth, requireRole } from '../middleware/auth.js';
import { uploadCover, uploadEpub } from '../middleware/upload.js';
import { validate } from '../middleware/validate.js';
import {
  createBookBody,
  idParams,
  joinBody,
  submitBody,
  updateBookBody,
  writerBooksQuery,
} from '../validators/writer.js';

const router = Router();

router.use(requireAuth);

// Any signed-in reader can become a writer.
router.post('/join', validate({ body: joinBody }), writer.join);

router.use(requireRole('writer', 'admin'));

router.get('/stats', writer.stats);
router.get('/books', validate({ query: writerBooksQuery }), writer.list);
router.post('/books', validate({ body: createBookBody }), writer.create);
router.get('/books/:id', validate({ params: idParams }), writer.getOne);
router.patch('/books/:id', validate({ params: idParams, body: updateBookBody }), writer.update);
router.delete('/books/:id', validate({ params: idParams }), writer.remove);

router.put('/books/:id/cover', validate({ params: idParams }), uploadCover, writer.setCover);
router.put('/books/:id/file', validate({ params: idParams }), uploadEpub, writer.setEpub);

router.post('/books/:id/submit', validate({ params: idParams, body: submitBody }), writer.submit);
router.post('/books/:id/unpublish', validate({ params: idParams }), writer.unpublish);

export default router;
