import * as bookService from '../services/bookService.js';
import { asyncHandler } from '../utils/asyncHandler.js';

export const listBooks = asyncHandler(async (req, res) => {
  const { data, meta } = await bookService.listBooks(req.valid.query);
  res.json({ data, meta });
});

export const getBook = asyncHandler(async (req, res) => {
  res.json({ data: await bookService.getBySlug(req.valid.params.slug) });
});

export const getGenres = asyncHandler(async (req, res) => {
  res.json({ data: await bookService.getGenres(req.valid.query) });
});

export const getCollection = asyncHandler(async (req, res) => {
  const { name } = req.valid.params;
  const { limit } = req.valid.query;
  res.json({ data: await bookService.getCollection(name, limit) });
});
