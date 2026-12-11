import { z } from 'zod';
import { GENRE_SLUGS } from '../constants.js';

const email = z.string().trim().toLowerCase().email('Enter a valid email').max(254);
// bcrypt only uses the first 72 bytes, so cap there.
const password = z.string().min(8, 'Password must be at least 8 characters').max(72);

export const registerBody = z.object({
  name: z.string().trim().min(2, 'Name is too short').max(80),
  email,
  password,
  // Admins are created with `npm run admin:create`, never through the API.
  role: z.enum(['reader', 'writer']).default('reader'),
});

export const loginBody = z.object({
  email,
  password: z.string().min(1, 'Password is required').max(72),
});

export const updateMeBody = z.object({
  name: z.string().trim().min(2).max(80).optional(),
  penName: z.string().trim().max(80).optional(),
  bio: z.string().trim().max(1000).optional(),
  avatar: z.string().trim().url().max(500).optional(),
  favoriteGenres: z.array(z.enum(GENRE_SLUGS)).max(10).optional(),
});
