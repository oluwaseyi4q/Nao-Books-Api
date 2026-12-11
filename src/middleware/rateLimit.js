import { rateLimit } from 'express-rate-limit';
import { AppError } from '../utils/AppError.js';

const base = {
  standardHeaders: 'draft-7',
  legacyHeaders: false,
  handler: (req, res, next) =>
    next(new AppError(429, 'RATE_LIMITED', 'Too many requests, please try again later.')),
};

// Whole API
export const apiLimiter = rateLimit({ ...base, windowMs: 15 * 60 * 1000, limit: 600 });

// Only failed logins count, so shared Wi-Fi (campus, office) doesn't lock everyone out.
export const loginLimiter = rateLimit({
  ...base,
  windowMs: 15 * 60 * 1000,
  limit: 20,
  skipSuccessfulRequests: true,
});

export const registerLimiter = rateLimit({ ...base, windowMs: 60 * 60 * 1000, limit: 20 });

// Discover calls Open Library on a cache miss, so keep it tighter than the rest of the API.
export const discoverLimiter = rateLimit({ ...base, windowMs: 60 * 1000, limit: 60 });

// Reports go to a human moderator, so keep them from being spammed.
export const reportLimiter = rateLimit({ ...base, windowMs: 60 * 60 * 1000, limit: 10 });
