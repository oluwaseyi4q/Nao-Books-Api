import mongoose from 'mongoose';
import { LIBRARY_STATUSES } from '../constants.js';

const { Schema } = mongoose;

const libraryItemSchema = new Schema(
  {
    userId: { type: Schema.Types.ObjectId, ref: 'User', required: true },
    bookId: { type: Schema.Types.ObjectId, ref: 'Book', required: true },

    // saved = in library, not started. reading / finished are derived from progress.
    status: { type: String, enum: LIBRARY_STATUSES, default: 'saved' },

    // EPUB CFI string (or "chapter:offset" for chapter-based books). The server never parses it.
    location: { type: String, trim: true, maxlength: 1000 },
    percent: { type: Number, default: 0, min: 0, max: 100 },

    startedAt: Date,
    finishedAt: Date,
    lastActivityAt: { type: Date, default: Date.now },

    // Device timestamp of the newest applied save. Older saves from other devices are ignored.
    clientUpdatedAt: Date,
  },
  { timestamps: true },
);

libraryItemSchema.index({ userId: 1, bookId: 1 }, { unique: true });
libraryItemSchema.index({ userId: 1, status: 1, lastActivityAt: -1 });
libraryItemSchema.index({ userId: 1, lastActivityAt: -1 });

export const LibraryItem = mongoose.model('LibraryItem', libraryItemSchema);
