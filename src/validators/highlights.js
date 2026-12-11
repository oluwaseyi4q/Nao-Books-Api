import { z } from 'zod';
import { HIGHLIGHT_COLORS } from '../constants.js';

const objectId = (name) => z.string().regex(/^[a-fA-F0-9]{24}$/, `Invalid ${name}`);

export const highlightParams = z.object({ bookId: objectId('book id'), id: objectId('highlight id') });

export const createHighlightBody = z.object({
  cfiRange: z.string().trim().min(1, 'cfiRange is required').max(1000),
  text: z.string().trim().min(1, 'Select some text to highlight').max(2000),
  note: z.string().trim().max(2000).optional(),
  color: z.enum(HIGHLIGHT_COLORS).optional(),
  chapter: z.string().trim().max(200).optional(),
  percent: z.number().min(0).max(100).optional(),
});

export const updateHighlightBody = z
  .object({
    note: z.string().trim().max(2000),
    color: z.enum(HIGHLIGHT_COLORS),
  })
  .partial()
  .refine((body) => Object.keys(body).length > 0, { message: 'Send a note or a colour to update' });
