import { Router } from 'express';
import * as highlights from '../controllers/highlightController.js';
import * as library from '../controllers/libraryController.js';
import { requireAuth } from '../middleware/auth.js';
import { validate } from '../middleware/validate.js';
import { createHighlightBody, highlightParams, updateHighlightBody } from '../validators/highlights.js';
import { bookIdParams, libraryQuery, progressBody } from '../validators/library.js';

const router = Router();

router.use(requireAuth);

router.get('/', validate({ query: libraryQuery }), library.list);
router.get('/:bookId', validate({ params: bookIdParams }), library.getOne);
router.put('/:bookId', validate({ params: bookIdParams }), library.add);
router.delete('/:bookId', validate({ params: bookIdParams }), library.remove);
router.put(
  '/:bookId/progress',
  validate({ params: bookIdParams, body: progressBody }),
  library.saveProgress,
);

// Highlights and notes
router.get('/:bookId/highlights', validate({ params: bookIdParams }), highlights.list);
router.post('/:bookId/highlights', validate({ params: bookIdParams, body: createHighlightBody }), highlights.create);
router.patch('/:bookId/highlights/:id', validate({ params: highlightParams, body: updateHighlightBody }), highlights.update);
router.delete('/:bookId/highlights/:id', validate({ params: highlightParams }), highlights.remove);

export default router;
