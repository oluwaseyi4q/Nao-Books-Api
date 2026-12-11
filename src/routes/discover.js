import { Router } from 'express';
import * as discover from '../controllers/discoverController.js';
import { validate } from '../middleware/validate.js';
import {
  discoverBrowseQuery,
  discoverSearchQuery,
  subjectParams,
  workParams,
} from '../validators/discover.js';

const router = Router();

router.get('/subjects', discover.listSubjects);
router.get(
  '/subjects/:subject',
  validate({ params: subjectParams, query: discoverBrowseQuery }),
  discover.browseSubject,
);
router.get('/search', validate({ query: discoverSearchQuery }), discover.search);
router.get('/works/:id', validate({ params: workParams }), discover.getWork);

export default router;
