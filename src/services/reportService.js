import { Book } from '../models/Book.js';
import { Report } from '../models/Report.js';
import { AppError } from '../utils/AppError.js';
import { PUBLIC_FILTER } from './bookService.js';

// A reader flags a published book (stolen content, plagiarism, explicit content, hate, other) for an admin to review.
export async function createReport(userId, bookId, { reason, details }) {
  if (!(await Book.exists({ _id: bookId, ...PUBLIC_FILTER }))) {
    throw AppError.notFound('Book not found');
  }

  try {
    const report = await Report.create({ reporterId: userId, bookId, reason, details });
    return { id: report._id, status: report.status };
  } catch (err) {
    if (err?.code === 11000) throw AppError.conflict('You already reported this book. A moderator will review it.');
    throw err;
  }
}
