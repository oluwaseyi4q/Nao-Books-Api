import { Book } from '../models/Book.js';
import { GENRES } from '../constants.js';
import { AppError } from '../utils/AppError.js';

// Every public query goes through this filter.
export const PUBLIC_FILTER = { status: 'published', deletedAt: null };

// Card fields only: no description, no file URL.
const LIST_FIELDS = [
  'title', 'slug', 'authorId', 'authorName', 'coverUrl', 'genre', 'tags', 'language',
  'ageRating', 'progressStatus', 'wordCount', 'readCount', 'ratingAvg', 'ratingCount', 'createdAt',
];
export const LIST_PROJECTION = Object.fromEntries(LIST_FIELDS.map((f) => [f, 1]));

const SORTS = {
  new: { createdAt: -1, _id: -1 },
  popular: { readCount: -1, _id: -1 },
  rating: { ratingAvg: -1, ratingCount: -1, _id: -1 },
  title: { title: 1, _id: 1 },
};

export function toPublic(doc) {
  const { _id, __v, deletedAt, score, ...rest } = doc;
  return { id: _id, ...rest };
}

export async function listBooks(query) {
  const { q, genre, tag, language, ageRating, progressStatus, page, limit } = query;

  const filter = { ...PUBLIC_FILTER };
  if (genre) filter.genre = genre;
  if (tag) filter.tags = tag;
  if (language) filter.language = language;
  if (ageRating) filter.ageRating = ageRating;
  if (progressStatus) filter.progressStatus = progressStatus;
  if (q) filter.$text = { $search: q };

  const sortKey = query.sort ?? (q ? 'relevance' : 'new');
  const useScore = Boolean(q) && sortKey === 'relevance';

  const projection = useScore ? { ...LIST_PROJECTION, score: { $meta: 'textScore' } } : LIST_PROJECTION;
  const sort = useScore ? { score: { $meta: 'textScore' } } : SORTS[sortKey] ?? SORTS.new;

  const [rows, total] = await Promise.all([
    Book.find(filter, projection)
      .sort(sort)
      .skip((page - 1) * limit)
      .limit(limit)
      .lean(),
    Book.countDocuments(filter),
  ]);

  return {
    data: rows.map(toPublic),
    meta: { page, limit, total, totalPages: Math.ceil(total / limit) },
  };
}

export async function getBySlug(slug) {
  const book = await Book.findOne({ slug, ...PUBLIC_FILTER })
    .select(
      '-fileUrl -deletedAt -__v -rejectionReason -takedownReason -sourceId ' +
        '-reviewedBy -reviewedAt -submittedAt -agreementAcceptedAt -agreementVersion',
    )
    .populate('authorId', 'name penName bio avatar')
    .lean();

  if (!book) throw AppError.notFound('Book not found');

  const { authorId, ...rest } = book;
  const author = authorId?._id
    ? { id: authorId._id, name: authorId.penName || authorId.name, bio: authorId.bio, avatar: authorId.avatar }
    : { name: book.authorName };

  return { ...toPublic(rest), author };
}

export async function getGenres({ nonEmpty }) {
  const rows = await Book.aggregate([
    { $match: PUBLIC_FILTER },
    { $group: { _id: '$genre', count: { $sum: 1 } } },
  ]);
  const counts = new Map(rows.map((r) => [r._id, r.count]));
  const genres = GENRES.map((g) => ({ ...g, count: counts.get(g.slug) ?? 0 }));
  return nonEmpty ? genres.filter((g) => g.count > 0) : genres;
}

const COLLECTIONS = {
  trending: { title: 'Trending', filter: {}, sort: { readCount: -1, createdAt: -1 } },
  new: { title: 'New arrivals', filter: {}, sort: { createdAt: -1 } },
  'new-writers': { title: 'New writers', filter: { source: 'writer' }, sort: { createdAt: -1 } },
  'short-reads': { title: 'Short reads', filter: { wordCount: { $gt: 0, $lte: 15000 } }, sort: { readCount: -1 } },
  kids: { title: 'For kids', filter: { ageRating: 'kids' }, sort: { readCount: -1 } },
  featured: { title: "Editor's picks", filter: { featured: true }, sort: { updatedAt: -1 } },
};

export async function getCollection(name, limit) {
  const def = COLLECTIONS[name];
  if (!def) throw AppError.notFound(`Unknown collection: ${name}`);

  const rows = await Book.find({ ...PUBLIC_FILTER, ...def.filter }, LIST_PROJECTION)
    .sort(def.sort)
    .limit(limit)
    .lean();

  return { name, title: def.title, data: rows.map(toPublic) };
}
