import * as reportService from '../services/reportService.js';
import { asyncHandler } from '../utils/asyncHandler.js';

export const create = asyncHandler(async (req, res) => {
  const data = await reportService.createReport(req.user.id, req.valid.params.bookId, req.valid.body);
  res.status(201).json({ data });
});
