import mongoose from 'mongoose';
import { MAX_HIGHLIGHTS_PER_BOOK } from '../constants.js';
import { Book } from '../models/Book.js';
import { Highlight } from '../models/Highlight.js';
import { AppError } from '../utils/AppError.js';
import { PUBLIC_FILTER } from './bookService.js';

const oid = (id) => new mongoose.Types.ObjectId(id);

export async function listHighlights(userId, bookId) {
  const rows = await Highlight.find({ userId: oid(userId), bookId: oid(bookId) }).sort({ percent: 1, createdAt: 1 });
  return rows.map((r) => r.toJSON());
}

// Marking the same passage again updates it instead of adding a copy.
export async function createHighlight(userId, bookId, body) {
  if (!(await Book.exists({ _id: bookId, ...PUBLIC_FILTER }))) throw AppError.notFound('Book not found');

  const key = { userId: oid(userId), bookId: oid(bookId), cfiRange: body.cfiRange };
  const existing = await Highlight.findOne(key);

  if (!existing && (await Highlight.countDocuments({ userId: key.userId, bookId: key.bookId })) >= MAX_HIGHLIGHTS_PER_BOOK) {
    throw AppError.conflict(`You can keep up to ${MAX_HIGHLIGHTS_PER_BOOK} highlights in one book`);
  }

  const { cfiRange, ...fields } = body;
  const row = await Highlight.findOneAndUpdate(key, { $set: fields }, { upsert: true, new: true, runValidators: true, setDefaultsOnInsert: true });
  return row.toJSON();
}

export async function updateHighlight(userId, bookId, id, patch) {
  const row = await Highlight.findOneAndUpdate(
    { _id: id, userId: oid(userId), bookId: oid(bookId) },
    { $set: patch },
    { new: true, runValidators: true },
  );
  if (!row) throw AppError.notFound('Highlight not found');
  return row.toJSON();
}

export async function deleteHighlight(userId, bookId, id) {
  await Highlight.deleteOne({ _id: id, userId: oid(userId), bookId: oid(bookId) });
}

// Removing a book from the library keeps highlights, so saving it again brings them back.
