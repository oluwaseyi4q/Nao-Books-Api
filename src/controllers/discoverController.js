import { DISCOVER_SUBJECTS } from '../constants.js';
import * as discoverService from '../services/discoverService.js';
import { asyncHandler } from '../utils/asyncHandler.js';

export const listSubjects = (req, res) => {
  res.json({ data: DISCOVER_SUBJECTS });
};

export const search = asyncHandler(async (req, res) => {
  const { data, meta } = await discoverService.searchBooks(req.valid.query);
  res.json({ data, meta });
});

export const browseSubject = asyncHandler(async (req, res) => {
  const { subject } = req.valid.params;
  const { data, meta } = await discoverService.browseSubject(subject, req.valid.query);
  res.json({ data, meta: { ...meta, subject } });
});

export const getWork = asyncHandler(async (req, res) => {
  res.json({ data: await discoverService.getWork(req.valid.params.id) });
});
