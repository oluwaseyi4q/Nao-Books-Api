import { AGREEMENT_VERSION } from '../constants.js';
import { Book } from '../models/Book.js';
import { LibraryItem } from '../models/LibraryItem.js';
import { User } from '../models/User.js';
import { AppError } from '../utils/AppError.js';
import { detectImage, isEpub } from '../utils/fileTypes.js';
import { slugify } from '../utils/slugify.js';
import { createBookWithSlug, generateUniqueSlug } from './slugService.js';
import { deleteFile, saveFile } from './storageService.js';

// A writer can only change a book while it is a draft or after it was rejected.
const EDITABLE = ['draft', 'rejected'];
const MIN_DESCRIPTION = 50;

const asJson = (doc) => doc.toJSON();

function toListItem(doc) {
  const { _id, __v, deletedAt, ...rest } = doc;
  return { id: _id, ...rest };
}

async function findOwned(userId, bookId) {
  const book = await Book.findOne({ _id: bookId, authorId: userId, deletedAt: null });
  if (!book) throw AppError.notFound('Book not found');
  return book;
}

function assertEditable(book) {
  if (!EDITABLE.includes(book.status)) {
    const hint =
      book.status === 'taken_down'
        ? 'This book was removed by a moderator. Contact support.'
        : 'Unpublish this book first, then edit it and submit it again.';
    throw AppError.conflict(`A ${book.status} book cannot be edited. ${hint}`);
  }
}

// The status condition makes every write safe even if two requests arrive at once.
const editableFilter = (userId, bookId) => ({
  _id: bookId,
  authorId: userId,
  status: { $in: EDITABLE },
  deletedAt: null,
});

export async function joinAsWriter(userId, { penName }) {
  const user = await User.findById(userId);
  if (!user) throw AppError.notFound('User not found');
  if (user.role === 'reader') user.role = 'writer';
  if (penName) user.penName = penName;
  await user.save();
  return user;
}

export async function createDraft(userId, data) {
  const user = await User.findById(userId).select('name penName');
  if (!user) throw AppError.notFound('User not found');

  const book = await createBookWithSlug({
    ...data,
    authorId: userId,
    authorName: user.penName || user.name,
    status: 'draft',
    source: 'writer',
    format: 'epub',
  });
  return asJson(book);
}

export async function listOwn(userId, { status, page, limit }) {
  const filter = { authorId: userId, deletedAt: null, ...(status && { status }) };
  const [rows, total] = await Promise.all([
    Book.find(filter)
      .select('-__v -sourceId')
      .sort({ updatedAt: -1, _id: -1 })
      .skip((page - 1) * limit)
      .limit(limit)
      .lean(),
    Book.countDocuments(filter),
  ]);
  return { data: rows.map(toListItem), meta: { page, limit, total, totalPages: Math.ceil(total / limit) } };
}

export async function getOwn(userId, bookId) {
  return asJson(await findOwned(userId, bookId));
}

export async function updateDraft(userId, bookId, patch) {
  const book = await findOwned(userId, bookId);
  assertEditable(book);

  const set = { ...patch };

  // Until a book has been published once, its link follows the title. After that the link stays stable.
  if (patch.title && !book.publishedAt && slugify(patch.title) !== slugify(book.title)) {
    set.slug = await generateUniqueSlug(patch.title);
  }

  const updated = await Book.findOneAndUpdate(
    editableFilter(userId, bookId),
    { $set: set },
    { new: true, runValidators: true },
  );
  if (!updated) throw AppError.conflict('This book can no longer be edited');
  return asJson(updated);
}

async function replaceFile({ userId, bookId, file, field, detect, folder, label }) {
  if (!file) throw AppError.badRequest(`Attach the ${label} in the "${field}" form field`);

  const type = detect(file.buffer);
  if (!type) throw new AppError(415, 'UNSUPPORTED_FILE', `That is not a valid ${label}`);

  const book = await findOwned(userId, bookId);
  assertEditable(book);

  const saved = await saveFile({ folder, buffer: file.buffer, ext: type.ext });

  const urlField = field === 'cover' ? 'coverUrl' : 'fileUrl';
  const updated = await Book.findOneAndUpdate(
    editableFilter(userId, bookId),
    { $set: { [urlField]: saved.url } },
    { new: true },
  );

  if (!updated) {
    await deleteFile(saved.url); // the book changed while uploading: don't keep the orphan file
    throw AppError.conflict('This book can no longer be edited');
  }

  await deleteFile(book[urlField]); // remove the file this upload replaced
  return asJson(updated);
}

export function setCover(userId, bookId, file) {
  return replaceFile({
    userId,
    bookId,
    file,
    field: 'cover',
    folder: 'covers',
    label: 'cover image (JPG, PNG or WebP, max 2 MB)',
    detect: detectImage,
  });
}

export function setEpub(userId, bookId, file) {
  return replaceFile({
    userId,
    bookId,
    file,
    field: 'file',
    folder: 'books',
    label: 'EPUB file (max 15 MB)',
    detect: (buf) => (isEpub(buf) ? { ext: '.epub' } : null),
  });
}

export async function submit(userId, bookId, { agreementVersion }) {
  if (agreementVersion !== AGREEMENT_VERSION) {
    throw AppError.conflict('The author agreement was updated. Please read and accept the latest version.');
  }

  const book = await findOwned(userId, bookId);
  assertEditable(book);

  const problems = [];
  if ((book.description ?? '').length < MIN_DESCRIPTION) {
    problems.push({ field: 'description', message: `Write a description of at least ${MIN_DESCRIPTION} characters` });
  }
  if (!book.coverUrl) problems.push({ field: 'cover', message: 'Upload a cover image' });
  if (!book.fileUrl) problems.push({ field: 'file', message: 'Upload your book as an EPUB file' });
  if (problems.length) {
    throw new AppError(400, 'NOT_READY', 'Complete your book before submitting it', problems);
  }

  const now = new Date();
  const updated = await Book.findOneAndUpdate(
    editableFilter(userId, bookId),
    {
      $set: { status: 'pending', submittedAt: now, agreementAcceptedAt: now, agreementVersion },
      $unset: { rejectionReason: 1 },
    },
    { new: true },
  );
  if (!updated) throw AppError.conflict('This book was already submitted');
  return asJson(updated);
}

// Pulls a published or pending book back to draft so it can be edited.
export async function unpublish(userId, bookId) {
  const updated = await Book.findOneAndUpdate(
    { _id: bookId, authorId: userId, status: { $in: ['published', 'pending'] }, deletedAt: null },
    { $set: { status: 'draft' } },
    { new: true },
  );
  if (updated) return asJson(updated);

  const book = await findOwned(userId, bookId); // 404 if it isn't theirs
  if (book.status === 'taken_down') {
    throw AppError.conflict('This book was removed by a moderator. Contact support.');
  }
  throw AppError.conflict(`This book is already a ${book.status}`);
}

// Soft delete: hides the book everywhere but keeps the record, so takedowns and reports stay traceable.
export async function remove(userId, bookId) {
  const result = await Book.updateOne(
    { _id: bookId, authorId: userId, deletedAt: null },
    { $set: { deletedAt: new Date() } },
  );
  if (result.matchedCount === 0) throw AppError.notFound('Book not found');
}

export async function getStats(userId) {
  const books = await Book.find({ authorId: userId, deletedAt: null })
    .select('title slug status readCount ratingAvg ratingCount createdAt')
    .sort({ createdAt: -1 })
    .lean();

  const ids = books.map((b) => b._id);
  const rows = ids.length
    ? await LibraryItem.aggregate([
        { $match: { bookId: { $in: ids } } },
        {
          $group: {
            _id: '$bookId',
            inLibraries: { $sum: 1 },
            readers: { $sum: { $cond: [{ $in: ['$status', ['reading', 'finished']] }, 1, 0] } },
            finished: { $sum: { $cond: [{ $eq: ['$status', 'finished'] }, 1, 0] } },
          },
        },
      ])
    : [];
  const byBook = new Map(rows.map((r) => [String(r._id), r]));

  const perBook = books.map((b) => {
    const s = byBook.get(String(b._id));
    const readers = s?.readers ?? 0;
    const finished = s?.finished ?? 0;
    return {
      id: b._id,
      title: b.title,
      slug: b.slug,
      status: b.status,
      reads: b.readCount,
      readers,
      finished,
      inLibraries: s?.inLibraries ?? 0,
      completionRate: readers ? Math.round((finished / readers) * 100) : 0,
      ratingAvg: b.ratingAvg,
      ratingCount: b.ratingCount,
    };
  });

  const count = (status) => books.filter((b) => b.status === status).length;
  return {
    totals: {
      books: books.length,
      published: count('published'),
      pending: count('pending'),
      drafts: count('draft'),
      rejected: count('rejected'),
      reads: perBook.reduce((sum, b) => sum + b.reads, 0),
      finished: perBook.reduce((sum, b) => sum + b.finished, 0),
    },
    books: perBook,
  };
}
