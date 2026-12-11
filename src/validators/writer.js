import { z } from 'zod';
import { AGE_RATINGS, BOOK_STATUSES, GENRE_SLUGS, PROGRESS_STATUSES, WRITER_LICENSES } from '../constants.js';

const objectId = z.string().regex(/^[a-fA-F0-9]{24}$/, 'Invalid id');

export const idParams = z.object({ id: objectId });

export const joinBody = z.object({
  penName: z.string().trim().min(2).max(80).optional(),
});

const fields = {
  title: z.string().trim().min(2, 'Title is too short').max(200),
  description: z.string().trim().max(5000),
  genre: z.enum(GENRE_SLUGS),
  tags: z.array(z.string().trim().toLowerCase().min(1).max(30)).max(10),
  language: z.string().trim().toLowerCase().regex(/^[a-z]{2,3}$/, 'Use a language code like en, yo, ha, ig, pcm'),
  ageRating: z.enum(AGE_RATINGS),
  progressStatus: z.enum(PROGRESS_STATUSES),
  license: z.enum(WRITER_LICENSES),
};

export const createBookBody = z.object({
  title: fields.title,
  genre: fields.genre,
  description: fields.description.default(''),
  tags: fields.tags.default([]),
  language: fields.language.default('en'),
  ageRating: fields.ageRating.default('teen'),
  progressStatus: fields.progressStatus.default('completed'),
  license: fields.license.default('all-rights-reserved'),
});

export const updateBookBody = z
  .object({
    title: fields.title,
    genre: fields.genre,
    description: fields.description,
    tags: fields.tags,
    language: fields.language,
    ageRating: fields.ageRating,
    progressStatus: fields.progressStatus,
    license: fields.license,
  })
  .partial()
  .refine((body) => Object.keys(body).length > 0, { message: 'Send at least one field to update' });

export const submitBody = z.object({
  acceptAgreement: z.literal(true, { errorMap: () => ({ message: 'You must accept the author agreement' }) }),
  // The version the writer was shown. If the agreement changed since, they must read it again.
  agreementVersion: z.string().min(1),
});

export const writerBooksQuery = z.object({
  status: z.enum(BOOK_STATUSES).optional(),
  page: z.coerce.number().int().min(1).default(1),
  limit: z.coerce.number().int().min(1).max(50).default(20),
});
