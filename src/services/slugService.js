import crypto from 'node:crypto';
import { Book } from '../models/Book.js';
import { slugify } from '../utils/slugify.js';

export async function generateUniqueSlug(title) {
  const base = slugify(title);
  if (!(await Book.exists({ slug: base }))) return base;

  for (let n = 2; n <= 10; n += 1) {
    const candidate = `${base}-${n}`;
    if (!(await Book.exists({ slug: candidate }))) return candidate;
  }
  return `${base}-${crypto.randomBytes(3).toString('hex')}`;
}

// Creates a book with a unique slug. If two books with the same title are created at the same moment,
// the unique index rejects one of them and this retries with a fresh slug.
export async function createBookWithSlug(data) {
  for (let attempt = 0; ; attempt += 1) {
    const slug = await generateUniqueSlug(data.title);
    try {
      return await Book.create({ ...data, slug });
    } catch (err) {
      const slugClash = err?.code === 11000 && err.keyPattern?.slug;
      if (!slugClash || attempt >= 2) throw err;
    }
  }
}
