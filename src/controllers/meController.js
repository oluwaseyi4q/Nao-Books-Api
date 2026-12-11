import * as authService from '../services/authService.js';
import { asyncHandler } from '../utils/asyncHandler.js';

export const getMe = asyncHandler(async (req, res) => {
  res.json({ data: await authService.getUser(req.user.id) });
});

export const updateMe = asyncHandler(async (req, res) => {
  res.json({ data: await authService.updateUser(req.user.id, req.valid.body) });
});
