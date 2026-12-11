import { z } from 'zod';
import { LIBRARY_STATUSES } from '../constants.js';

export const bookIdParams = z.object({
  bookId: z.string().regex(/^[a-fA-F0-9]{24}$/, 'Invalid book id'),
});

export const libraryQuery = z.object({
  status: z.enum(LIBRARY_STATUSES).optional(),
  page: z.coerce.number().int().min(1).default(1),
  limit: z.coerce.number().int().min(1).max(50).default(20),
});

export const progressBody = z.object({
  location: z.string().trim().min(1, 'location is required').max(1000),
  percent: z.number().min(0).max(100),
  // When the reader moved on the device. Used so the newest save wins across devices.
  clientUpdatedAt: z.coerce.date().optional(),
});
