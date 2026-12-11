import * as adminService from '../services/adminService.js';
import { asyncHandler } from '../utils/asyncHandler.js';

export const summary = asyncHandler(async (req, res) => {
  res.json({ data: await adminService.getSummary() });
});

export const listBooks = asyncHandler(async (req, res) => {
  const { data, meta } = await adminService.listBooks(req.valid.query);
  res.json({ data, meta });
});

export const getBook = asyncHandler(async (req, res) => {
  res.json({ data: await adminService.getBook(req.valid.params.id) });
});

export const approve = asyncHandler(async (req, res) => {
  res.json({ data: await adminService.approve(req.user.id, req.valid.params.id) });
});

export const reject = asyncHandler(async (req, res) => {
  res.json({ data: await adminService.reject(req.user.id, req.valid.params.id, req.valid.body.reason) });
});

export const takedown = asyncHandler(async (req, res) => {
  res.json({ data: await adminService.takedown(req.user.id, req.valid.params.id, req.valid.body.reason) });
});

export const restore = asyncHandler(async (req, res) => {
  res.json({ data: await adminService.restore(req.user.id, req.valid.params.id) });
});

export const listReports = asyncHandler(async (req, res) => {
  const { data, meta } = await adminService.listReports(req.valid.query);
  res.json({ data, meta });
});

export const resolveReport = asyncHandler(async (req, res) => {
  res.json({ data: await adminService.resolveReport(req.user.id, req.valid.params.id, req.valid.body) });
});

export const searchUsers = asyncHandler(async (req, res) => {
  res.json({ data: await adminService.searchUsers(req.valid.query) });
});

export const setUserRole = asyncHandler(async (req, res) => {
  res.json({ data: await adminService.setUserRole(req.user.id, req.valid.params.id, req.valid.body.role) });
});

export const updateBookMeta = asyncHandler(async (req, res) => {
  res.json({ data: await adminService.updateBookMeta(req.valid.params.id, req.valid.body) });
});
