import mongoose from 'mongoose';
import { REPORT_REASONS, REPORT_STATUSES } from '../constants.js';

const { Schema } = mongoose;

const reportSchema = new Schema(
  {
    reporterId: { type: Schema.Types.ObjectId, ref: 'User', required: true },
    bookId: { type: Schema.Types.ObjectId, ref: 'Book', required: true },
    reason: { type: String, enum: REPORT_REASONS, required: true },
    details: { type: String, trim: true, maxlength: 1000 },
    status: { type: String, enum: REPORT_STATUSES, default: 'open' },
    resolvedBy: { type: Schema.Types.ObjectId, ref: 'User' },
    resolvedAt: Date,
    resolutionNote: { type: String, trim: true, maxlength: 1000 },
  },
  { timestamps: true },
);

// One open report per user per book. They can report again after it is resolved.
reportSchema.index(
  { reporterId: 1, bookId: 1 },
  { unique: true, partialFilterExpression: { status: 'open' } },
);
reportSchema.index({ status: 1, createdAt: 1 });
reportSchema.index({ bookId: 1, status: 1 });

export const Report = mongoose.model('Report', reportSchema);
