import mongoose from 'mongoose';
import { Book } from '../models/Book.js';
import { LibraryItem } from '../models/LibraryItem.js';
import { AppError } from '../utils/AppError.js';
import { LIST_PROJECTION, PUBLIC_FILTER, toPublic } from './bookService.js';

// At or past this point the book counts as finished.
const FINISHED_AT_PERCENT = 98;

const oid = (id) => new mongoose.Types.ObjectId(id);

async function assertPublishedBook(bookId) {
  if (!(await Book.exists({ _id: bookId, ...PUBLIC_FILTER }))) {
    throw AppError.notFound('Book not found');
  }
}

function serialize(item, book) {
  const out = {
    id: item._id,
    bookId: item.bookId,
    status: item.status,
    percent: item.percent,
    location: item.location ?? null,
    startedAt: item.startedAt ?? null,
    finishedAt: item.finishedAt ?? null,
    lastActivityAt: item.lastActivityAt,
    addedAt: item.createdAt,
  };
  if (book) out.book = book;
  return out;
}

// Two simultaneous upserts for a new item can collide on the unique index; the retry then matches the existing doc.
async function retryOnDuplicate(fn) {
  try {
    return await fn();
  } catch (err) {
    if (err?.code === 11000) return fn();
    throw err;
  }
}

export async function listLibrary(userId, { status, page, limit }) {
  const match = { userId: oid(userId), ...(status && { status }) };

  const [result] = await LibraryItem.aggregate([
    { $match: match },
    { $sort: { lastActivityAt: -1, _id: -1 } },
    {
      // Join the book and drop anything unpublished or taken down.
      $lookup: {
        from: Book.collection.name,
        let: { bid: '$bookId' },
        pipeline: [
          { $match: { $expr: { $eq: ['$_id', '$$bid'] }, ...PUBLIC_FILTER } },
          { $project: LIST_PROJECTION },
        ],
        as: 'book',
      },
    },
    { $unwind: '$book' },
    {
      $facet: {
        data: [{ $skip: (page - 1) * limit }, { $limit: limit }],
        total: [{ $count: 'n' }],
      },
    },
  ]);

  const total = result?.total?.[0]?.n ?? 0;
  const data = (result?.data ?? []).map((row) => serialize(row, toPublic(row.book)));

  return { data, meta: { page, limit, total, totalPages: Math.ceil(total / limit) } };
}

export async function getLibraryItem(userId, bookId) {
  const item = await LibraryItem.findOne({ userId: oid(userId), bookId: oid(bookId) }).lean();
  return item ? { inLibrary: true, ...serialize(item) } : { inLibrary: false };
}

// Idempotent: saving a book that is already in the library changes nothing.
export async function addToLibrary(userId, bookId) {
  await assertPublishedBook(bookId);

  const item = await retryOnDuplicate(() =>
    LibraryItem.findOneAndUpdate(
      { userId: oid(userId), bookId: oid(bookId) },
      { $setOnInsert: { status: 'saved', percent: 0, lastActivityAt: new Date() } },
      { upsert: true, new: true },
    ).lean(),
  );

  return serialize(item);
}

// Removing a book also removes its reading progress.
export async function removeFromLibrary(userId, bookId) {
  await LibraryItem.deleteOne({ userId: oid(userId), bookId: oid(bookId) });
}

export async function saveProgress(userId, bookId, { location, percent, clientUpdatedAt }) {
  await assertPublishedBook(bookId);

  const now = new Date();
  // A device clock running ahead must not be able to block other devices, so future timestamps become "now".
  const at = clientUpdatedAt && clientUpdatedAt < now ? clientUpdatedAt : now;
  const status = percent >= FINISHED_AT_PERCENT ? 'finished' : 'reading';
  const key = { userId: oid(userId), bookId: oid(bookId) };

  let item;
  for (let attempt = 0; ; attempt += 1) {
    try {
      // Newest wins: only matches when nothing is stored yet or the stored save is older.
      item = await LibraryItem.findOneAndUpdate(
        { ...key, $or: [{ clientUpdatedAt: null }, { clientUpdatedAt: { $lt: at } }] },
        { $set: { location, percent, status, clientUpdatedAt: at, lastActivityAt: now } },
        { upsert: true, new: true, runValidators: true },
      ).lean();
      break;
    } catch (err) {
      if (err?.code !== 11000) throw err;
      if (attempt === 1) {
        // A newer save already exists, so this one is out of date: report it, change nothing.
        const current = await LibraryItem.findOne(key).lean();
        return { applied: false, item: serialize(current) };
      }
    }
  }

  // First time this user reads this book: stamp startedAt once and count the read once.
  if (!item.startedAt) {
    const claim = await LibraryItem.updateOne({ _id: item._id, startedAt: null }, { $set: { startedAt: now } });
    if (claim.modifiedCount === 1) {
      item.startedAt = now;
      await Book.updateOne({ _id: bookId }, { $inc: { readCount: 1 } });
    }
  }

  if (status === 'finished' && !item.finishedAt) {
    await LibraryItem.updateOne({ _id: item._id, finishedAt: null }, { $set: { finishedAt: now } });
    item.finishedAt = now;
  }

  return { applied: true, item: serialize(item) };
}
