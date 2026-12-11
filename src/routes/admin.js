import { Router } from 'express';
import * as admin from '../controllers/adminController.js';
import { requireAuth, requireRole } from '../middleware/auth.js';
import { validate } from '../middleware/validate.js';
import {
  adminBooksQuery,
  bookMetaBody,
  idParams,
  reasonBody,
  reportsQuery,
  resolveReportBody,
  roleBody,
  usersQuery,
} from '../validators/admin.js';

const router = Router();

router.use(requireAuth, requireRole('admin'));

router.get('/summary', admin.summary);

// Review queue: GET /admin/books?status=pending (default), oldest submission first
router.get('/books', validate({ query: adminBooksQuery }), admin.listBooks);
router.get('/books/:id', validate({ params: idParams }), admin.getBook);
router.patch('/books/:id/meta', validate({ params: idParams, body: bookMetaBody }), admin.updateBookMeta);
router.post('/books/:id/approve', validate({ params: idParams }), admin.approve);
router.post('/books/:id/reject', validate({ params: idParams, body: reasonBody }), admin.reject);
router.post('/books/:id/takedown', validate({ params: idParams, body: reasonBody }), admin.takedown);
router.post('/books/:id/restore', validate({ params: idParams }), admin.restore);

router.get('/reports', validate({ query: reportsQuery }), admin.listReports);
router.post('/reports/:id/resolve', validate({ params: idParams, body: resolveReportBody }), admin.resolveReport);

router.get('/users', validate({ query: usersQuery }), admin.searchUsers);
router.patch('/users/:id/role', validate({ params: idParams, body: roleBody }), admin.setUserRole);

export default router;
