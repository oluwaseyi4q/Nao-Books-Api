import { Router } from 'express';
import * as catalog from '../controllers/catalogController.js';
import { validate } from '../middleware/validate.js';
import {
  collectionParams,
  collectionQuery,
  genresQuery,
  listBooksQuery,
  slugParams,
} from '../validators/books.js';

const router = Router();

router.get('/books', validate({ query: listBooksQuery }), catalog.listBooks);
router.get('/books/:slug', validate({ params: slugParams }), catalog.getBook);
router.get('/genres', validate({ query: genresQuery }), catalog.getGenres);
router.get(
  '/collections/:name',
  validate({ params: collectionParams, query: collectionQuery }),
  catalog.getCollection,
);

export default router;
