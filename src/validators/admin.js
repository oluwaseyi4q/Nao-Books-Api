import { z } from 'zod';
import { AGE_RATINGS, BOOK_STATUSES, GENRE_SLUGS, REPORT_REASONS, REPORT_STATUSES, ROLES } from '../constants.js';

const objectId = z.string().regex(/^[a-fA-F0-9]{24}$/, 'Invalid id');
const page = z.coerce.number().int().min(1).default(1);
const limit = z.coerce.number().int().min(1).max(50).default(20);

export const idParams = z.object({ id: objectId });

export const adminBooksQuery = z.object({
  status: z.enum(BOOK_STATUSES).default('pending'),
  page,
  limit,
});

export const reasonBody = z.object({
  reason: z.string().trim().min(5, 'Give a reason of at least 5 characters').max(1000),
});

export const reportsQuery = z.object({
  status: z.enum(REPORT_STATUSES).default('open'),
  page,
  limit,
});

export const resolveReportBody = z.object({
  action: z.enum(['dismiss', 'takedown']),
  note: z.string().trim().max(1000).optional(),
});

export const usersQuery = z.object({
  q: z.string().trim().min(2).max(100),
  limit: z.coerce.number().int().min(1).max(50).default(20),
});

// Moderator edits to how a book is shelved. Does not touch the writer's text or files.
export const bookMetaBody = z
  .object({
    genre: z.enum(GENRE_SLUGS),
    ageRating: z.enum(AGE_RATINGS),
    featured: z.boolean(),
  })
  .partial()
  .refine((body) => Object.keys(body).length > 0, { message: 'Send at least one field to update' });

export const roleBody = z.object({ role: z.enum(ROLES) });

// Reader-facing report
export const createReportBody = z.object({
  reason: z.enum(REPORT_REASONS),
  details: z.string().trim().max(1000).optional(),
});
