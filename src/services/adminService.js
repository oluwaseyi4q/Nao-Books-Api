import { Book } from '../models/Book.js';
import { Report } from '../models/Report.js';
import { User } from '../models/User.js';
import { AppError } from '../utils/AppError.js';

const escapeRegex = (s) => s.replace(/[.*+?^${}()|[\]\\]/g, '\\$&');
const pageMeta = (page, limit, total) => ({ page, limit, total, totalPages: Math.ceil(total / limit) });

// Moves a book from one of the allowed statuses to a new state. The status condition is part of the
// query, so two admins acting on the same book at once can't both succeed.
async function transition(bookId, fromStatuses, set, unset) {
  const update = { $set: set, ...(unset && { $unset: unset }) };
  const book = await Book.findOneAndUpdate(
    { _id: bookId, status: { $in: fromStatuses }, deletedAt: null },
    update,
    { new: true, runValidators: true },
  );
  if (book) return book;

  const current = await Book.findOne({ _id: bookId, deletedAt: null }).select('status').lean();
  if (!current) throw AppError.notFound('Book not found');
  throw AppError.conflict(`This book is ${current.status}, so that action does not apply`);
}

function mapReviewRow(doc) {
  const { _id, __v, authorId, deletedAt, ...rest } = doc;
  const author = authorId?._id
    ? { id: authorId._id, name: authorId.name, penName: authorId.penName, email: authorId.email }
    : null;
  return { id: _id, ...rest, author };
}

export async function getSummary() {
  const [pendingBooks, openReports] = await Promise.all([
    Book.countDocuments({ status: 'pending', deletedAt: null }),
    Report.countDocuments({ status: 'open' }),
  ]);
  return { pendingBooks, openReports };
}

// The review queue shows the oldest submission first. Other statuses show the most recently changed first.
export async function listBooks({ status, page, limit }) {
  const filter = { status, deletedAt: null };
  const sort = status === 'pending' ? { submittedAt: 1, _id: 1 } : { updatedAt: -1, _id: -1 };

  const [rows, total] = await Promise.all([
    Book.find(filter)
      .sort(sort)
      .skip((page - 1) * limit)
      .limit(limit)
      .populate('authorId', 'name penName email')
      .lean(),
    Book.countDocuments(filter),
  ]);
  return { data: rows.map(mapReviewRow), meta: pageMeta(page, limit, total) };
}

export async function getBook(bookId) {
  const doc = await Book.findOne({ _id: bookId, deletedAt: null }).populate('authorId', 'name penName email').lean();
  if (!doc) throw AppError.notFound('Book not found');
  const openReports = await Report.countDocuments({ bookId, status: 'open' });
  return { ...mapReviewRow(doc), openReports };
}

export async function approve(adminId, bookId) {
  const now = new Date();
  const book = await transition(
    bookId,
    ['pending'],
    { status: 'published', reviewedAt: now, reviewedBy: adminId },
    { rejectionReason: 1 },
  );
  // First approval sets the publish date. Re-approvals after an unpublish keep the original.
  if (!book.publishedAt) {
    await Book.updateOne({ _id: bookId, publishedAt: null }, { $set: { publishedAt: now } });
    book.publishedAt = now;
  }
  return book.toJSON();
}

export async function reject(adminId, bookId, reason) {
  const book = await transition(bookId, ['pending'], {
    status: 'rejected',
    rejectionReason: reason,
    reviewedAt: new Date(),
    reviewedBy: adminId,
  });
  return book.toJSON();
}

export async function takedown(adminId, bookId, reason, { exceptReportId } = {}) {
  const now = new Date();
  const book = await transition(bookId, ['published'], {
    status: 'taken_down',
    takedownReason: reason,
    reviewedAt: now,
    reviewedBy: adminId,
  });

  // Every other open report about this book is now handled.
  await Report.updateMany(
    { bookId, status: 'open', ...(exceptReportId && { _id: { $ne: exceptReportId } }) },
    { $set: { status: 'actioned', resolvedBy: adminId, resolvedAt: now, resolutionNote: 'Book taken down' } },
  );
  return book.toJSON();
}

export async function restore(adminId, bookId) {
  const book = await transition(
    bookId,
    ['taken_down'],
    { status: 'published', reviewedAt: new Date(), reviewedBy: adminId },
    { takedownReason: 1 },
  );
  return book.toJSON();
}

export async function listReports({ status, page, limit }) {
  const filter = { status };
  const [rows, total] = await Promise.all([
    Report.find(filter)
      .sort({ createdAt: 1, _id: 1 })
      .skip((page - 1) * limit)
      .limit(limit)
      .populate('bookId', 'title slug authorName status')
      .populate('reporterId', 'name email')
      .lean(),
    Report.countDocuments(filter),
  ]);

  const data = rows.map((r) => {
    const { _id, __v, bookId, reporterId, ...rest } = r;
    return {
      id: _id,
      ...rest,
      book: bookId?._id ? { id: bookId._id, title: bookId.title, slug: bookId.slug, authorName: bookId.authorName, status: bookId.status } : null,
      reporter: reporterId?._id ? { id: reporterId._id, name: reporterId.name, email: reporterId.email } : null,
    };
  });
  return { data, meta: pageMeta(page, limit, total) };
}

export async function resolveReport(adminId, reportId, { action, note }) {
  const report = await Report.findOne({ _id: reportId, status: 'open' });
  if (!report) {
    if (await Report.exists({ _id: reportId })) throw AppError.conflict('This report was already resolved');
    throw AppError.notFound('Report not found');
  }

  if (action === 'takedown') {
    try {
      await takedown(adminId, report.bookId, note || `Removed after a report (${report.reason})`, {
        exceptReportId: report._id,
      });
    } catch (err) {
      // Already unpublished or removed by someone else: the goal is met, so still close this report.
      if (!(err instanceof AppError && err.status === 409)) throw err;
    }
  }

  const resolved = await Report.findOneAndUpdate(
    { _id: reportId, status: 'open' },
    {
      $set: {
        status: action === 'dismiss' ? 'dismissed' : 'actioned',
        resolvedBy: adminId,
        resolvedAt: new Date(),
        ...(note && { resolutionNote: note }),
      },
    },
    { new: true },
  );
  if (!resolved) throw AppError.conflict('This report was already resolved');
  return resolved.toJSON();
}

export async function searchUsers({ q, limit }) {
  const pattern = new RegExp(escapeRegex(q), 'i');
  const users = await User.find({ $or: [{ email: pattern }, { name: pattern }, { penName: pattern }] })
    .sort({ createdAt: -1 })
    .limit(limit);
  return users.map((u) => u.toJSON());
}

// The role change shows up in the person's access token within 15 minutes, when it is next refreshed.
export async function setUserRole(adminId, userId, role) {
  if (String(adminId) === String(userId)) {
    throw AppError.badRequest('You cannot change your own role');
  }
  const user = await User.findByIdAndUpdate(userId, { $set: { role } }, { new: true });
  if (!user) throw AppError.notFound('User not found');
  return user.toJSON();
}

// Lets a moderator fix the shelf a book sits on, or feature it ("Naomi's picks").
export async function updateBookMeta(bookId, patch) {
  const book = await Book.findOneAndUpdate(
    { _id: bookId, deletedAt: null },
    { $set: patch },
    { new: true, runValidators: true },
  );
  if (!book) throw AppError.notFound('Book not found');
  return book.toJSON();
}
