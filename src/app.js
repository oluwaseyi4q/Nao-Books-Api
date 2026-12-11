import cookieParser from 'cookie-parser';
import cors from 'cors';
import express from 'express';
import helmet from 'helmet';
import mongoose from 'mongoose';
import pinoHttp from 'pino-http';
import { clientOrigins, env, isProd } from './config/env.js';
import { errorHandler, notFound } from './middleware/errorHandler.js';
import { apiLimiter } from './middleware/rateLimit.js';
import routes from './routes/index.js';
import { UPLOAD_ROOT } from './services/storageService.js';
import { logger } from './utils/logger.js';

export const app = express();

// Behind a reverse proxy in production (Render, Railway, Nginx...), so rate limits see real client IPs.
if (isProd) app.set('trust proxy', 1);

app.disable('x-powered-by');
app.use(helmet());
app.use(cors({ origin: clientOrigins, credentials: true }));
app.use(pinoHttp({ logger, autoLogging: env.NODE_ENV !== 'test' }));

// Uploaded EPUBs and covers. Filenames are random UUIDs, so they can be cached forever.
// helmet defaults to Cross-Origin-Resource-Policy: same-origin, which would stop the frontend
// (a different origin) from showing covers or loading EPUBs, so it is relaxed for this path only.
app.use(
  '/files',
  express.static(UPLOAD_ROOT, {
    index: false,
    dotfiles: 'deny',
    maxAge: '30d',
    immutable: true,
    setHeaders: (res) => {
      res.setHeader('Cross-Origin-Resource-Policy', 'cross-origin');
      res.setHeader('X-Content-Type-Options', 'nosniff');
    },
  }),
);

app.use(express.json({ limit: '1mb' }));
app.use(cookieParser());

app.get('/health', (req, res) => {
  res.json({ status: 'ok', db: mongoose.connection.readyState === 1 });
});

app.use('/api/v1', apiLimiter, routes);

app.use(notFound);
app.use(errorHandler);
