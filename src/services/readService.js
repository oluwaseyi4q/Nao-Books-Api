import { Book } from '../models/Book.js';
import { LibraryItem } from '../models/LibraryItem.js';
import { AppError } from '../utils/AppError.js';
import { PUBLIC_FILTER } from './bookService.js';

// The single place that decides how a reader gets a book's file.
// v1 is free, so this returns the stored URL. When paid books arrive, check the purchase here
// and return a short-lived signed URL instead. Nothing else in the app needs to change.
export function getReadUrl(book /* , userId */) {
  return book.fileUrl ?? null;
}

export async function getReadInfo(userId, bookId) {
  const book = await Book.findOne({ _id: bookId, ...PUBLIC_FILTER })
    .select('title slug authorName coverUrl format language fileUrl')
    .lean();

  if (!book) throw AppError.notFound('Book not found');

  if (book.format === 'chapters') {
    throw new AppError(501, 'NOT_IMPLEMENTED', 'Chapter-based books are not available yet');
  }

  const fileUrl = getReadUrl(book, userId);
  if (!fileUrl) {
    throw new AppError(404, 'FILE_NOT_AVAILABLE', 'This book has no readable file yet');
  }

  const item = await LibraryItem.findOne({ userId, bookId }).select('location percent status').lean();

  return {
    book: {
      id: book._id,
      title: book.title,
      slug: book.slug,
      authorName: book.authorName,
      coverUrl: book.coverUrl ?? null,
      format: book.format,
      language: book.language,
    },
    fileUrl,
    // Where to resume. Null when the user hasn't read this book yet.
    progress: item?.location ? { location: item.location, percent: item.percent, status: item.status } : null,
  };
}
