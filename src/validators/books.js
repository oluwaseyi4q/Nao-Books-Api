import { z } from 'zod';
import { AGE_RATINGS, GENRE_SLUGS, PROGRESS_STATUSES } from '../constants.js';

export const listBooksQuery = z.object({
  q: z.string().trim().min(1).max(100).optional(),
  genre: z.enum(GENRE_SLUGS).optional(),
  tag: z.string().trim().toLowerCase().min(1).max(40).optional(),
  language: z.string().trim().toLowerCase().regex(/^[a-z]{2,3}$/, 'Use a language code like en, yo, ha, ig, pcm').optional(),
  ageRating: z.enum(AGE_RATINGS).optional(),
  progressStatus: z.enum(PROGRESS_STATUSES).optional(),
  sort: z.enum(['relevance', 'new', 'popular', 'rating', 'title']).optional(),
  page: z.coerce.number().int().min(1).default(1),
  limit: z.coerce.number().int().min(1).max(50).default(20),
});

export const slugParams = z.object({
  slug: z.string().trim().toLowerCase().min(1).max(120),
});

export const genresQuery = z.object({
  nonEmpty: z
    .enum(['true', 'false'])
    .default('false')
    .transform((v) => v === 'true'),
});

export const collectionParams = z.object({
  name: z.string().trim().toLowerCase().min(1).max(40),
});

export const collectionQuery = z.object({
  limit: z.coerce.number().int().min(1).max(50).default(12),
});
