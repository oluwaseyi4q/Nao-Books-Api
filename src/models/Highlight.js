import mongoose from 'mongoose';
import { HIGHLIGHT_COLORS } from '../constants.js';

const { Schema } = mongoose;

// A passage a reader marked, with an optional note. The server never parses the CFI; it only stores and returns it.
const highlightSchema = new Schema(
  {
    userId: { type: Schema.Types.ObjectId, ref: 'User', required: true },
    bookId: { type: Schema.Types.ObjectId, ref: 'Book', required: true },
    cfiRange: { type: String, required: true, trim: true, maxlength: 1000 },
    text: { type: String, required: true, trim: true, maxlength: 2000 },
    note: { type: String, trim: true, maxlength: 2000, default: '' },
    color: { type: String, enum: HIGHLIGHT_COLORS, default: 'gold' },
    chapter: { type: String, trim: true, maxlength: 200, default: '' },
    // How far through the book the passage is, so highlights list in reading order.
    percent: { type: Number, min: 0, max: 100, default: 0 },
  },
  { timestamps: true },
);

highlightSchema.index({ userId: 1, bookId: 1, cfiRange: 1 }, { unique: true });
highlightSchema.index({ userId: 1, bookId: 1, percent: 1 });

highlightSchema.set('toJSON', {
  transform: (doc, ret) => {
    ret.id = ret._id;
    delete ret._id;
    delete ret.__v;
    delete ret.userId;
    return ret;
  },
});

export const Highlight = mongoose.model('Highlight', highlightSchema);
