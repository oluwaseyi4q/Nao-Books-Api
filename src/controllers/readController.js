import * as readService from '../services/readService.js';
import { asyncHandler } from '../utils/asyncHandler.js';

export const getReadInfo = asyncHandler(async (req, res) => {
  res.json({ data: await readService.getReadInfo(req.user.id, req.valid.params.bookId) });
});
