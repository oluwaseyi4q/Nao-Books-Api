// Discover: search and browse any book through Open Library (https://openlibrary.org/developers/api).
// Metadata and covers only. Most of these books can't be read inside Nao Books.
import { env } from '../config/env.js';
import { AppError } from '../utils/AppError.js';
import { TtlCache } from '../utils/ttlCache.js';

const BASE = 'https://openlibrary.org';
const COVERS = 'https://covers.openlibrary.org/b/id';
const USER_AGENT = env.OPEN_LIBRARY_CONTACT ? `NaoBooks/0.1 (${env.OPEN_LIBRARY_CONTACT})` : 'NaoBooks/0.1';

// Open Library allows 1 request/second anonymously and 3/second for apps that identify themselves.
const MIN_GAP_MS = env.OPEN_LIBRARY_CONTACT ? 350 : 1100;
const MAX_QUEUE_WAIT_MS = 5000;
const REQUEST_TIMEOUT_MS = 20000; // slow links (and Open Library on a bad day) need more than 8 seconds
const SEARCH_TTL_MS = 10 * 60 * 1000;
const WORK_TTL_MS = 24 * 60 * 60 * 1000;
const SEARCH_FIELDS = 'key,title,author_name,first_publish_year,cover_i,edition_count,subject,ratings_average';

const cache = new TtlCache({ max: 500 });
const sleep = (ms) => new Promise((resolve) => setTimeout(resolve, ms));

const unavailable = () =>
  new AppError(502, 'DISCOVER_UNAVAILABLE', 'Book search is unavailable right now. Try again shortly.');
const busy = () => new AppError(503, 'DISCOVER_BUSY', 'Book search is busy. Try again shortly.');

// Spaces upstream calls apart so the whole server stays under Open Library's limit.
let nextSlot = 0;
async function throttle() {
  const now = Date.now();
  const wait = Math.max(0, nextSlot - now);
  if (wait > MAX_QUEUE_WAIT_MS) throw busy();
  nextSlot = Math.max(now, nextSlot) + MIN_GAP_MS;
  if (wait > 0) await sleep(wait);
}

async function olFetch(path, params = {}) {
  const url = new URL(path, BASE);
  for (const [key, value] of Object.entries(params)) {
    if (value !== undefined && value !== '') url.searchParams.set(key, String(value));
  }

  await throttle();

  // One retry on a network failure or timeout. A second failure is reported to the reader.
  let res;
  for (let attempt = 0; attempt < 2 && !res; attempt += 1) {
    try {
      res = await fetch(url, {
        headers: { 'User-Agent': USER_AGENT, Accept: 'application/json' },
        signal: AbortSignal.timeout(REQUEST_TIMEOUT_MS),
      });
    } catch {
      if (attempt === 1) throw unavailable();
    }
  }

  if (res.status === 404) throw AppError.notFound('Book not found');
  if (res.status === 429 || res.status === 503) throw busy();
  if (!res.ok) throw unavailable();

  try {
    return await res.json();
  } catch {
    throw unavailable();
  }
}

function mapSearchDoc(doc) {
  const id = String(doc.key ?? '').replace('/works/', '');
  return {
    id,
    source: 'openlibrary',
    title: doc.title,
    authors: doc.author_name ?? [],
    firstPublishYear: doc.first_publish_year ?? null,
    editionCount: doc.edition_count ?? null,
    coverUrl: doc.cover_i ? `${COVERS}/${doc.cover_i}-M.jpg` : null,
    subjects: (doc.subject ?? []).slice(0, 5),
    ratingAvg: doc.ratings_average ? Math.round(doc.ratings_average * 10) / 10 : null,
    url: `${BASE}${doc.key}`,
  };
}

export function searchBooks({ q, sort = 'relevance', lang, page = 1, limit = 20 }) {
  const key = `search:${JSON.stringify([q.toLowerCase(), sort, lang ?? '', page, limit])}`;

  return cache.getOrFetch(key, SEARCH_TTL_MS, async () => {
    const json = await olFetch('/search.json', {
      q,
      fields: SEARCH_FIELDS,
      sort: sort === 'relevance' ? undefined : sort,
      lang,
      page,
      limit,
    });

    // The docs show both spellings of the total, so accept either.
    const total = json.numFound ?? json.num_found ?? 0;
    const data = (json.docs ?? []).filter((d) => d.key && d.title).map(mapSearchDoc);

    return { data, meta: { page, limit, total, totalPages: Math.ceil(total / limit) } };
  });
}

export function browseSubject(subject, { sort = 'relevance', lang, page = 1, limit = 20 }) {
  // The route validator only allows letters, digits, spaces and basic punctuation, so quotes can't be injected.
  return searchBooks({ q: `subject:"${subject}"`, sort, lang, page, limit });
}

export function getWork(id) {
  return cache.getOrFetch(`work:${id}`, WORK_TTL_MS, async () => {
    const work = await olFetch(`/works/${id}.json`);

    const rawDescription = typeof work.description === 'string' ? work.description : work.description?.value;
    const coverId = (work.covers ?? []).find((c) => Number.isInteger(c) && c > 0);

    return {
      id,
      source: 'openlibrary',
      title: work.title,
      description: (rawDescription ?? '').trim(),
      subjects: (work.subjects ?? []).slice(0, 15),
      firstPublishDate: work.first_publish_date ?? null,
      coverUrl: coverId ? `${COVERS}/${coverId}-L.jpg` : null,
      url: `${BASE}/works/${id}`,
    };
  });
}
