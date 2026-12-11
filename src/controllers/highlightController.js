import * as highlights from '../services/highlightService.js';
import { asyncHandler } from '../utils/asyncHandler.js';

export const list = asyncHandler(async (req, res) => {
  res.json({ data: await highlights.listHighlights(req.user.id, req.valid.params.bookId) });
});

export const create = asyncHandler(async (req, res) => {
  res.status(201).json({ data: await highlights.createHighlight(req.user.id, req.valid.params.bookId, req.valid.body) });
});

export const update = asyncHandler(async (req, res) => {
  const { bookId, id } = req.valid.params;
  res.json({ data: await highlights.updateHighlight(req.user.id, bookId, id, req.valid.body) });
});

export const remove = asyncHandler(async (req, res) => {
  const { bookId, id } = req.valid.params;
  await highlights.deleteHighlight(req.user.id, bookId, id);
  res.status(204).end();
});
