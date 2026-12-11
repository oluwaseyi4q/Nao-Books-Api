// Imports public-domain books from Project Gutenberg through the Gutendex API (https://gutendex.com).
// Downloads the EPUB and cover into our own storage, because browsers can't load EPUBs from gutenberg.org
// (no CORS headers) and we shouldn't hotlink their servers.
//
// IMPORTANT: Gutenberg says its site is for human visitors and that automated access can get an IP blocked.
// This importer is therefore deliberately gentle: it is slow, and it STOPS at the first sign of being refused
// (HTTP 403, 429 or 503) instead of retrying. For anything beyond a small batch, download the EPUBs by hand
// and use `npm run import:folder` instead.
import { env } from '../config/env.js';
import { Book } from '../models/Book.js';
import { detectImage, isEpub } from '../utils/fileTypes.js';
import { logger } from '../utils/logger.js';
import { createBookWithSlug } from './slugService.js';
import { deleteFile, saveFile } from './storageService.js';

const GUTENDEX_URL = 'https://gutendex.com/books/';
const USER_AGENT = env.OPEN_LIBRARY_CONTACT ? `NaoBooks/0.1 (${env.OPEN_LIBRARY_CONTACT})` : 'NaoBooks/0.1';
const MAX_EPUB_BYTES = 25 * 1024 * 1024;
const MAX_COVER_BYTES = 2 * 1024 * 1024;
const MAX_FAILURES_IN_A_ROW = 5;
const BLOCK_STATUSES = new Set([403, 429, 503]);

const sleep = (ms) => new Promise((resolve) => setTimeout(resolve, ms));

// Thrown when the remote site refuses us. The import stops immediately.
export class BlockedError extends Error {
  constructor(status, url) {
    super(`${new URL(url).host} refused the request (HTTP ${status})`);
    this.name = 'BlockedError';
    this.status = status;
  }
}

// ---- Mapping (pure, no network or database) ----------------------------------------------

// First matching rule wins. These are heuristics, so imported genres can be wrong. Fix them in the admin panel later.
const GENRE_RULES = [
  ['kids', /children|juvenile|nursery/],
  ['poetry', /poetry|poems|\bverse\b/],
  ['horror', /horror|gothic|ghost|vampire|supernatural/],
  ['thriller', /detective|mystery|crime|thriller|suspense|espionage/],
  ['fantasy', /science fiction|fantasy|utopia|dystopia/],
  ['folktales', /folklore|fairy tales|mythology|legends|fables|folk tales/],
  ['romance', /love stories|romance|courtship/],
  ['short-stories', /short stories/],
  ['historical', /historical/],
  ['biography', /biography|autobiograph|memoirs/],
  ['faith', /religion|bible|christian|theology|islam|sermons|prayer/],
  ['business', /economics|business|finance|accounting/],
  ['self-help', /self-help|philosophy|conduct of life|success|ethics|happiness/],
  ['tech', /computer|programming|engineering|technology/],
  ['health', /medicine|health|hygiene|diet|cooking/],
  ['education', /education|grammar|textbooks|mathematics|science|history|geography|language/],
];
const FICTION_HINT = /fiction|novel|stories|literature|drama|plays|humor/;

export function pickGenre(text) {
  for (const [genre, pattern] of GENRE_RULES) {
    if (pattern.test(text)) return genre;
  }
  return FICTION_HINT.test(text) ? 'drama' : 'education';
}

// "Austen, Jane" -> "Jane Austen"
export function cleanAuthor(name) {
  const parts = String(name ?? '').split(',').map((p) => p.trim()).filter(Boolean);
  if (parts.length < 2) return parts[0] ?? 'Anonymous';
  return `${parts[1]} ${parts[0]}`;
}

// Turns subject lines like "England -- Fiction" into short lowercase tags.
export function makeTags(labels, max = 10) {
  return [
    ...new Set(
      labels
        .flatMap((s) => String(s).split(/\s+--\s+/))
        .map((s) => s.replace(/^browsing:\s*/i, '').trim().toLowerCase())
        .filter((s) => s && s.length <= 40),
    ),
  ].slice(0, max);
}

// Nigeria protects works for the author's life plus 70 years, so we only accept people who died by maxDeathYear.
// Translators count too: a modern translation of an old book is still protected.
function isOldEnough(people, maxDeathYear) {
  return people.every((p) => {
    if (Number.isInteger(p.death_year)) return p.death_year <= maxDeathYear;
    return /^(anonymous|unknown)/i.test(p.name ?? '');
  });
}

export function mapGutendexBook(r, { maxDeathYear = 1955 } = {}) {
  // false = public domain in the USA. null (unknown) and true are both skipped.
  if (r.copyright !== false) return { skip: 'not-confirmed-public-domain' };

  const epubKey = Object.keys(r.formats ?? {}).find((k) => k.startsWith('application/epub+zip'));
  if (!epubKey) return { skip: 'no-epub' };

  const language = (r.languages ?? [])[0];
  if (!language || !/^[a-z]{2,3}$/.test(language)) return { skip: 'no-language' };

  const title = String(r.title ?? '').trim().slice(0, 200);
  if (!title) return { skip: 'no-title' };

  const authors = r.authors ?? [];
  if (!isOldEnough(authors, maxDeathYear) || !isOldEnough(r.translators ?? [], maxDeathYear)) {
    return { skip: 'author-too-recent-or-unknown' };
  }

  const labels = [...(r.bookshelves ?? []), ...(r.subjects ?? [])].map((s) => String(s));
  const genre = pickGenre(labels.join(' | ').toLowerCase());

  const summary = String(r.summaries?.[0] ?? '')
    .replace(/\s*\(This is an automatically generated summary\.\)\s*$/i, '')
    .trim()
    .slice(0, 1000);

  return {
    doc: {
      title,
      authorName: authors.length ? authors.slice(0, 3).map((a) => cleanAuthor(a.name)).join(', ') : 'Anonymous',
      description: summary,
      genre,
      tags: makeTags(labels),
      language,
      ageRating: genre === 'kids' ? 'kids' : 'teen',
      format: 'epub',
      progressStatus: 'completed',
      source: 'gutenberg',
      sourceId: String(r.id),
      license: 'public-domain',
      status: 'published',
    },
    // 1) the static cached file, 2) the address Gutendex lists, 3) the smaller "no images" edition, which is
    // what we fall back to when the big one is too large for Gutenberg's cache.
    epubUrls: [
      ...new Set([
        `https://www.gutenberg.org/cache/epub/${r.id}/pg${r.id}-images.epub`,
        r.formats[epubKey],
        `https://www.gutenberg.org/cache/epub/${r.id}/pg${r.id}.epub`,
      ]),
    ],
    coverUrl: r.formats['image/jpeg'] ?? null,
  };
}

// ---- Download and save ---------------------------------------------------------------------

// Gutenberg's cache server answers "503 Response object too large" for some big files. That is a problem
// with that one file, not a block on us, so it must not stop the whole import.
export class TooLargeError extends Error {
  constructor(url) {
    super(`${url} is too large for the remote cache`);
    this.name = 'TooLargeError';
  }
}

// Returns a Buffer, or null when the file doesn't exist (404).
// Throws TooLargeError for the cache's "too large" error, and BlockedError when we are actually refused.
async function download(url, maxBytes) {
  const res = await fetch(url, {
    headers: { 'User-Agent': USER_AGENT },
    signal: AbortSignal.timeout(60_000),
  });
  if (BLOCK_STATUSES.has(res.status)) {
    const body = (await res.text().catch(() => '')).slice(0, 1000);
    if (/response object too large/i.test(body)) throw new TooLargeError(url);
    throw new BlockedError(res.status, url);
  }
  if (res.status === 404) return null;
  if (!res.ok) throw new Error(`HTTP ${res.status} for ${url}`);

  const declared = Number(res.headers.get('content-length'));
  if (declared && declared > maxBytes) throw new Error('File is too large');

  const buffer = Buffer.from(await res.arrayBuffer());
  if (buffer.length > maxBytes) throw new Error('File is too large');
  return buffer;
}

// Tries each address in order. Returns { buffer } or { skip: reason }.
async function downloadEpub(urls) {
  let tooLarge = false;
  for (const url of urls) {
    try {
      const buffer = await download(url, MAX_EPUB_BYTES);
      if (buffer && isEpub(buffer)) return { buffer };
    } catch (err) {
      if (!(err instanceof TooLargeError)) throw err;
      tooLarge = true; // try the next, smaller variant
    }
  }
  return { skip: tooLarge ? 'too-large-for-gutenberg-cache' : 'no-valid-epub' };
}

async function importOne({ doc, epubUrls, coverUrl }) {
  const { buffer: epub, skip } = await downloadEpub(epubUrls);
  if (!epub) return { skip };

  const savedUrls = [];
  try {
    const file = await saveFile({ folder: 'books', buffer: epub, ext: '.epub' });
    savedUrls.push(file.url);

    let storedCover;
    if (coverUrl) {
      try {
        const image = await download(coverUrl, MAX_COVER_BYTES);
        const type = image && detectImage(image);
        if (type) {
          const cover = await saveFile({ folder: 'covers', buffer: image, ext: type.ext });
          savedUrls.push(cover.url);
          storedCover = cover.url;
        }
      } catch (err) {
        if (err instanceof BlockedError) throw err;
        logger.debug({ err }, 'Cover download failed, importing without a cover');
      }
    }

    await createBookWithSlug({ ...doc, fileUrl: file.url, coverUrl: storedCover, publishedAt: new Date() });
    return { imported: true };
  } catch (err) {
    await Promise.all(savedUrls.map(deleteFile)); // don't leave orphan files behind
    throw err;
  }
}

// ---- Import loop -----------------------------------------------------------------------------

export function buildStartUrl({ languages = 'en', topic, search } = {}) {
  const url = new URL(GUTENDEX_URL);
  url.searchParams.set('languages', languages);
  url.searchParams.set('copyright', 'false');
  url.searchParams.set('mime_type', 'application/epub'); // prefix match
  if (topic) url.searchParams.set('topic', topic);
  if (search) url.searchParams.set('search', search);
  return url.toString();
}

export async function importFromGutendex({
  limit = 50,
  languages = 'en',
  topic,
  search,
  maxDeathYear = 1955,
  delayMs = 2000,
  maxPages = 50,
  dryRun = false,
  onProgress = () => {},
} = {}) {
  const stats = { seen: 0, imported: 0, failed: 0, skipped: {}, stopped: null };
  const skip = (reason) => {
    stats.skipped[reason] = (stats.skipped[reason] ?? 0) + 1;
  };

  let url = buildStartUrl({ languages, topic, search });
  let failuresInARow = 0;

  pages: for (let page = 0; url && page < maxPages && stats.imported < limit; page += 1) {
    const res = await fetch(url, { headers: { 'User-Agent': USER_AGENT }, signal: AbortSignal.timeout(20_000) });
    if (BLOCK_STATUSES.has(res.status)) {
      stats.stopped = `Gutendex refused the request (HTTP ${res.status}).`;
      break;
    }
    if (!res.ok) throw new Error(`Gutendex returned HTTP ${res.status}`);
    const json = await res.json();

    for (const record of json.results ?? []) {
      if (stats.imported >= limit) break;
      stats.seen += 1;

      const mapped = mapGutendexBook(record, { maxDeathYear });
      if (mapped.skip) {
        skip(mapped.skip);
        continue;
      }

      if (await Book.exists({ source: 'gutenberg', sourceId: mapped.doc.sourceId })) {
        skip('already-imported');
        continue;
      }

      if (dryRun) {
        stats.imported += 1;
        onProgress({ title: mapped.doc.title, genre: mapped.doc.genre, dryRun: true });
        continue;
      }

      try {
        const result = await importOne(mapped);
        failuresInARow = 0;
        if (result.skip) {
          skip(result.skip);
        } else {
          stats.imported += 1;
          onProgress({ title: mapped.doc.title, genre: mapped.doc.genre });
        }
      } catch (err) {
        if (err instanceof BlockedError) {
          stats.stopped = `${err.message}. Stopped so we don't make it worse.`;
          break pages;
        }
        stats.failed += 1;
        failuresInARow += 1;
        logger.warn({ err, id: mapped.doc.sourceId }, 'Import failed for one book');
        if (failuresInARow >= MAX_FAILURES_IN_A_ROW) {
          stats.stopped = `${MAX_FAILURES_IN_A_ROW} failures in a row.`;
          break pages;
        }
      }

      await sleep(delayMs);
    }

    url = json.next;
  }

  return stats;
}
