// Imports every .epub file in a folder. Title, author, language, description, subjects and the cover are
// read from inside each EPUB. This is the safe way to load books you downloaded yourself.
import crypto from 'node:crypto';
import fs from 'node:fs/promises';
import path from 'node:path';
import { GENRE_SLUGS } from '../constants.js';
import { Book } from '../models/Book.js';
import { detectImage, isEpub } from '../utils/fileTypes.js';
import { readEpubMetadata } from './epubService.js';
import { cleanAuthor, makeTags, pickGenre } from './importService.js';
import { createBookWithSlug } from './slugService.js';
import { deleteFile, saveFile } from './storageService.js';

const MAX_EPUB_BYTES = 25 * 1024 * 1024;

// Pure: turns what was read from the EPUB into a book record.
export function buildDocFromEpub(meta, { genre, ageRating, language, sourceId, license = 'public-domain' } = {}) {
  const title = meta.title.slice(0, 200);
  if (!title) return { skip: 'no-title' };

  const chosenGenre = genre ?? pickGenre([...meta.subjects, meta.title].join(' | ').toLowerCase());
  const lang = language ?? (/^[a-z]{2,3}$/.test(meta.language) ? meta.language : 'en');

  return {
    doc: {
      title,
      authorName: meta.creators.length ? meta.creators.slice(0, 3).map(cleanAuthor).join(', ').slice(0, 120) : 'Unknown',
      description: meta.description.slice(0, 1000),
      genre: GENRE_SLUGS.includes(chosenGenre) ? chosenGenre : 'drama',
      tags: makeTags(meta.subjects),
      language: lang,
      ageRating: ageRating ?? (chosenGenre === 'kids' ? 'kids' : 'teen'),
      format: 'epub',
      progressStatus: 'completed',
      source: 'other',
      sourceId, // hash of the file, so the same file is never imported twice
      license,
      status: 'published',
    },
  };
}

export async function importFolder({ dir, genre, ageRating, language, dryRun = false, onProgress = () => {} }) {
  const names = (await fs.readdir(dir)).filter((n) => n.toLowerCase().endsWith('.epub')).sort();
  const stats = { files: names.length, imported: 0, failed: 0, skipped: {} };
  const skip = (reason, name) => {
    stats.skipped[reason] = (stats.skipped[reason] ?? 0) + 1;
    onProgress({ file: name, skipped: reason });
  };

  for (const name of names) {
    const file = path.join(dir, name);
    const savedUrls = [];
    try {
      const { size } = await fs.stat(file);
      if (size > MAX_EPUB_BYTES) {
        skip('file-too-large', name);
        continue;
      }

      const buffer = await fs.readFile(file);
      if (!isEpub(buffer)) {
        skip('not-a-valid-epub', name);
        continue;
      }

      const parsed = readEpubMetadata(buffer);
      if (parsed.error) {
        skip(`unreadable-details:${parsed.error}`, name);
        continue;
      }

      const sourceId = `sha1:${crypto.createHash('sha1').update(buffer).digest('hex')}`;
      const built = buildDocFromEpub(parsed.meta, { genre, ageRating, language, sourceId });
      if (built.skip) {
        skip(built.skip, name);
        continue;
      }

      if (await Book.exists({ source: 'other', sourceId })) {
        skip('already-imported', name);
        continue;
      }

      if (dryRun) {
        stats.imported += 1;
        onProgress({ file: name, title: built.doc.title, author: built.doc.authorName, genre: built.doc.genre, cover: Boolean(parsed.coverBuffer), dryRun: true });
        continue;
      }

      const epubFile = await saveFile({ folder: 'books', buffer, ext: '.epub' });
      savedUrls.push(epubFile.url);

      let coverUrl;
      const type = parsed.coverBuffer && detectImage(parsed.coverBuffer);
      if (type) {
        const cover = await saveFile({ folder: 'covers', buffer: parsed.coverBuffer, ext: type.ext });
        savedUrls.push(cover.url);
        coverUrl = cover.url;
      }

      await createBookWithSlug({ ...built.doc, fileUrl: epubFile.url, coverUrl, publishedAt: new Date() });
      stats.imported += 1;
      onProgress({ file: name, title: built.doc.title, author: built.doc.authorName, genre: built.doc.genre, cover: Boolean(coverUrl) });
    } catch (err) {
      await Promise.all(savedUrls.map(deleteFile)); // don't leave orphan files behind
      stats.failed += 1;
      onProgress({ file: name, error: err.message });
    }
  }

  return stats;
}
