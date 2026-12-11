import 'dotenv/config';
import { z } from 'zod';

const schema = z.object({
  NODE_ENV: z.enum(['development', 'test', 'production']).default('development'),
  PORT: z.coerce.number().int().default(4000),
  MONGODB_URI: z.string().min(1, 'MONGODB_URI is required'),
  JWT_ACCESS_SECRET: z.string().min(32, 'JWT_ACCESS_SECRET must be at least 32 characters'),
  JWT_REFRESH_SECRET: z.string().min(32, 'JWT_REFRESH_SECRET must be at least 32 characters'),
  ACCESS_TOKEN_TTL: z.string().default('15m'),
  REFRESH_TOKEN_DAYS: z.coerce.number().int().min(1).default(30),
  CLIENT_URL: z.string().default('http://localhost:5173'),
  // Contact email sent to Open Library and Project Gutenberg in the User-Agent (also raises Open Library's limit).
  OPEN_LIBRARY_CONTACT: z.string().trim().default(''),
  // Where uploaded books and covers are stored (local-disk driver).
  UPLOAD_DIR: z.string().trim().default('./uploads'),
  // Public URL of this API, used to build links to uploaded files. Defaults to http://localhost:PORT.
  API_PUBLIC_URL: z.string().trim().default(''),
  // 'local' keeps files on this server's disk. 's3' uses any S3-compatible bucket (Cloudflare R2, Backblaze B2, AWS S3).
  STORAGE_DRIVER: z.enum(['local', 's3']).default('local'),
  S3_ENDPOINT: z.string().trim().default(''), // R2: https://<account-id>.r2.cloudflarestorage.com
  S3_REGION: z.string().trim().default('auto'),
  S3_BUCKET: z.string().trim().default(''),
  S3_ACCESS_KEY_ID: z.string().trim().default(''),
  S3_SECRET_ACCESS_KEY: z.string().trim().default(''),
  // Public address of the bucket, no trailing slash (R2: the r2.dev address or your own domain).
  S3_PUBLIC_URL: z.string().trim().default(''),
}).superRefine((v, ctx) => {
  if (v.STORAGE_DRIVER !== 's3') return;
  for (const k of ['S3_ENDPOINT', 'S3_BUCKET', 'S3_ACCESS_KEY_ID', 'S3_SECRET_ACCESS_KEY', 'S3_PUBLIC_URL']) {
    if (!v[k]) ctx.addIssue({ code: 'custom', path: [k], message: `${k} is required when STORAGE_DRIVER=s3` });
  }
});

const parsed = schema.safeParse(process.env);

if (!parsed.success) {
  console.error('Invalid environment variables:');
  for (const issue of parsed.error.issues) {
    console.error(` - ${issue.path.join('.')}: ${issue.message}`);
  }
  process.exit(1);
}

export const env = parsed.data;
export const isProd = env.NODE_ENV === 'production';
export const clientOrigins = env.CLIENT_URL.split(',').map((o) => o.trim()).filter(Boolean);
export const apiPublicUrl = (env.API_PUBLIC_URL || `http://localhost:${env.PORT}`).replace(/\/+$/, '');
