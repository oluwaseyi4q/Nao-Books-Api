// Moves books and covers from the local uploads folder into your S3/R2 bucket and updates the
// addresses stored on each book. Safe to run again: files already in the bucket are skipped.
// Usage (with STORAGE_DRIVER=s3 and the S3_* values in .env, and the old API_PUBLIC_URL still set):
//   npm run files:to-bucket
import fs from 'node:fs/promises';
import path from 'node:path';
import { connectDb, disconnectDb } from '../src/config/db.js';
import { apiPublicUrl, env } from '../src/config/env.js';
import { Book } from '../src/models/Book.js';
import { UPLOAD_ROOT, saveFileAtKey } from '../src/services/storageService.js';

if (env.STORAGE_DRIVER !== 's3') {
  console.error('Set STORAGE_DRIVER=s3 and the S3_* values in .env first.');
  process.exit(1);
}

const oldBase = `${apiPublicUrl}/files/`;
await connectDb();

let moved = 0;
let missing = 0;
for (const field of ['fileUrl', 'coverUrl']) {
  const books = await Book.find({ [field]: { $regex: `^${oldBase.replace(/[.*+?^${}()|[\]\\]/g, '\\$&')}` } }).select(`${field} title`);
  for (const book of books) {
    const key = decodeURIComponent(book[field].slice(oldBase.length));
    const source = path.resolve(UPLOAD_ROOT, key);
    if (!source.startsWith(UPLOAD_ROOT + path.sep)) continue;
    let buffer;
    try {
      buffer = await fs.readFile(source);
    } catch {
      console.warn(`Missing on disk, skipped: ${key} (${book.title})`);
      missing += 1;
      continue;
    }
    const { url } = await saveFileAtKey({ key, buffer });
    await Book.updateOne({ _id: book._id }, { $set: { [field]: url } });
    moved += 1;
    console.log(`Moved ${key}`);
  }
}

console.log(`Done. Moved ${moved} file${moved === 1 ? '' : 's'}${missing ? `, ${missing} missing on disk` : ''}.`);
await disconnectDb();
