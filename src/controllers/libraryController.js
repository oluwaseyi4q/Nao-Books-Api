import * as libraryService from '../services/libraryService.js';
import { asyncHandler } from '../utils/asyncHandler.js';

export const list = asyncHandler(async (req, res) => {
  const { data, meta } = await libraryService.listLibrary(req.user.id, req.valid.query);
  res.json({ data, meta });
});

export const getOne = asyncHandler(async (req, res) => {
  res.json({ data: await libraryService.getLibraryItem(req.user.id, req.valid.params.bookId) });
});

export const add = asyncHandler(async (req, res) => {
  res.json({ data: await libraryService.addToLibrary(req.user.id, req.valid.params.bookId) });
});

export const remove = asyncHandler(async (req, res) => {
  await libraryService.removeFromLibrary(req.user.id, req.valid.params.bookId);
  res.status(204).end();
});

export const saveProgress = asyncHandler(async (req, res) => {
  const result = await libraryService.saveProgress(req.user.id, req.valid.params.bookId, req.valid.body);
  res.json({ data: result });
});
