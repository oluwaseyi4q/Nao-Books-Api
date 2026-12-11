import mongoose from 'mongoose';
import {
  AGE_RATINGS,
  BOOK_FORMATS,
  BOOK_SOURCES,
  BOOK_STATUSES,
  GENRE_SLUGS,
  PROGRESS_STATUSES,
} from '../constants.js';

const { Schema } = mongoose;

const bookSchema = new Schema(
  {
    title: { type: String, required: true, trim: true, maxlength: 200 },
    slug: { type: String, required: true, unique: true },

    // authorId is set for writer submissions; imported books only have authorName.
    authorId: { type: Schema.Types.ObjectId, ref: 'User', index: true },
    authorName: { type: String, required: true, trim: true, maxlength: 120 },

    description: { type: String, default: '', trim: true, maxlength: 5000 },
    coverUrl: { type: String, trim: true },
    fileUrl: { type: String, trim: true }, // EPUB (never returned by public endpoints)
    format: { type: String, enum: BOOK_FORMATS, default: 'epub' },

    genre: { type: String, enum: GENRE_SLUGS, required: true },
    tags: {
      type: [String],
      default: [],
      set: (arr) =>
        [...new Set((arr || []).map((t) => String(t).trim().toLowerCase()).filter(Boolean))].slice(0, 20),
    },
    language: { type: String, default: 'en', lowercase: true, trim: true, match: /^[a-z]{2,3}$/ },
    ageRating: { type: String, enum: AGE_RATINGS, default: 'teen' },

    status: { type: String, enum: BOOK_STATUSES, default: 'draft' },
    rejectionReason: { type: String, trim: true, maxlength: 1000 },
    takedownReason: { type: String, trim: true, maxlength: 1000 },
    progressStatus: { type: String, enum: PROGRESS_STATUSES, default: 'completed' },

    // Review trail
    submittedAt: Date,
    reviewedAt: Date,
    reviewedBy: { type: Schema.Types.ObjectId, ref: 'User' },
    agreementAcceptedAt: Date,
    agreementVersion: String,

    source: { type: String, enum: BOOK_SOURCES, default: 'writer' },
    sourceId: { type: String, trim: true },
    license: { type: String, default: 'all-rights-reserved', trim: true },

    featured: { type: Boolean, default: false },
    wordCount: { type: Number, default: 0, min: 0 },
    readCount: { type: Number, default: 0, min: 0 },
    ratingAvg: { type: Number, default: 0, min: 0, max: 5 },
    ratingCount: { type: Number, default: 0, min: 0 },

    publishedAt: Date,
    deletedAt: { type: Date, default: null },
  },
  { timestamps: true },
);

// NOTE: `language` is a field name MongoDB text indexes treat specially, so the
// override field is pointed at a name that doesn't exist and stemming is off.
// Without this, saving a book with language "yo" or "pcm" fails.
bookSchema.index(
  { title: 'text', authorName: 'text', tags: 'text', description: 'text' },
  {
    name: 'book_text',
    weights: { title: 10, authorName: 5, tags: 3, description: 1 },
    default_language: 'none',
    language_override: 'textLanguage',
  },
);
bookSchema.index({ status: 1, genre: 1, createdAt: -1 });
bookSchema.index({ status: 1, language: 1, createdAt: -1 });
bookSchema.index({ status: 1, readCount: -1 });
bookSchema.index({ status: 1, submittedAt: 1 }); // admin review queue, oldest first
bookSchema.index(
  { source: 1, sourceId: 1 },
  { unique: true, partialFilterExpression: { sourceId: { $type: 'string' } } },
);

bookSchema.set('toJSON', {
  transform: (doc, ret) => {
    ret.id = ret._id;
    delete ret._id;
    delete ret.__v;
    return ret;
  },
});

export const Book = mongoose.model('Book', bookSchema);
