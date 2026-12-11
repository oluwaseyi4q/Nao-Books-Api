import { signAccessToken } from '../utils/tokens.js';
import * as writerService from '../services/writerService.js';
import { asyncHandler } from '../utils/asyncHandler.js';

// Returns a fresh access token because the old one still says "reader" until it expires.
export const join = asyncHandler(async (req, res) => {
  const user = await writerService.joinAsWriter(req.user.id, req.valid.body);
  res.json({ data: { user, accessToken: signAccessToken(user) } });
});

export const create = asyncHandler(async (req, res) => {
  res.status(201).json({ data: await writerService.createDraft(req.user.id, req.valid.body) });
});

export const list = asyncHandler(async (req, res) => {
  const { data, meta } = await writerService.listOwn(req.user.id, req.valid.query);
  res.json({ data, meta });
});

export const getOne = asyncHandler(async (req, res) => {
  res.json({ data: await writerService.getOwn(req.user.id, req.valid.params.id) });
});

export const update = asyncHandler(async (req, res) => {
  res.json({ data: await writerService.updateDraft(req.user.id, req.valid.params.id, req.valid.body) });
});

export const setCover = asyncHandler(async (req, res) => {
  res.json({ data: await writerService.setCover(req.user.id, req.valid.params.id, req.file) });
});

export const setEpub = asyncHandler(async (req, res) => {
  res.json({ data: await writerService.setEpub(req.user.id, req.valid.params.id, req.file) });
});

export const submit = asyncHandler(async (req, res) => {
  res.json({ data: await writerService.submit(req.user.id, req.valid.params.id, req.valid.body) });
});

export const unpublish = asyncHandler(async (req, res) => {
  res.json({ data: await writerService.unpublish(req.user.id, req.valid.params.id) });
});

export const remove = asyncHandler(async (req, res) => {
  await writerService.remove(req.user.id, req.valid.params.id);
  res.status(204).end();
});

export const stats = asyncHandler(async (req, res) => {
  res.json({ data: await writerService.getStats(req.user.id) });
});
