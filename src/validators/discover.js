import { z } from 'zod';

const sort = z.enum(['relevance', 'new', 'old']).default('relevance');
const lang = z.string().trim().toLowerCase().regex(/^[a-z]{2}$/, 'Use a 2-letter language code like en or fr').optional();
const page = z.coerce.number().int().min(1).default(1);
const limit = z.coerce.number().int().min(1).max(30).default(20);

export const discoverSearchQuery = z.object({
  q: z.string().trim().min(2, 'Type at least 2 characters').max(100),
  sort,
  lang,
  page,
  limit,
});

export const discoverBrowseQuery = z.object({ sort, lang, page, limit });

export const subjectParams = z.object({
  subject: z
    .string()
    .trim()
    .toLowerCase()
    .min(2)
    .max(60)
    .regex(/^[a-z0-9][a-z0-9 '&.,-]*$/, 'Invalid subject'),
});

// Open Library work ids look like OL45883W
export const workParams = z.object({
  id: z.string().trim().toUpperCase().regex(/^OL\d{1,12}W$/, 'Invalid work id'),
});
