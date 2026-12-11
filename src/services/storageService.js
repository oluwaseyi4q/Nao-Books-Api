// File storage. This is the only module that knows where files live.
// Two drivers: 'local' (disk, for development) and 's3' (any S3-compatible bucket, for hosting).
// Hosts like Render wipe the disk on every deploy, so use 's3' in production.
import { randomUUID } from 'node:crypto';
import fs from 'node:fs/promises';
import path from 'node:path';
import { apiPublicUrl, env } from '../config/env.js';

export const UPLOAD_ROOT = path.resolve(env.UPLOAD_DIR);
const useS3 = env.STORAGE_DRIVER === 's3';
const BASE_URL = useS3 ? env.S3_PUBLIC_URL.replace(/\/+$/, '') : `${apiPublicUrl}/files`;

const TYPES = { '.epub': 'application/epub+zip', '.jpg': 'image/jpeg', '.jpeg': 'image/jpeg', '.png': 'image/png', '.webp': 'image/webp' };

let s3;
async function client() {
  if (s3) return s3;
  const { S3Client } = await import('@aws-sdk/client-s3');
  s3 = new S3Client({
    region: env.S3_REGION,
    endpoint: env.S3_ENDPOINT,
    forcePathStyle: true,
    credentials: { accessKeyId: env.S3_ACCESS_KEY_ID, secretAccessKey: env.S3_SECRET_ACCESS_KEY },
  });
  return s3;
}

async function put(key, buffer) {
  if (useS3) {
    const { PutObjectCommand } = await import('@aws-sdk/client-s3');
    await (await client()).send(
      new PutObjectCommand({
        Bucket: env.S3_BUCKET,
        Key: key,
        Body: buffer,
        ContentType: TYPES[path.extname(key).toLowerCase()] ?? 'application/octet-stream',
        CacheControl: 'public, max-age=2592000, immutable',
      }),
    );
    return;
  }
  const target = path.join(UPLOAD_ROOT, key);
  await fs.mkdir(path.dirname(target), { recursive: true });
  await fs.writeFile(target, buffer);
}

// folder is a fixed internal name ("books" or "covers"), never user input.
export async function saveFile({ folder, buffer, ext }) {
  const key = `${folder}/${randomUUID()}${ext}`;
  await put(key, buffer);
  return { key, url: `${BASE_URL}/${key}` };
}

// Used by the migration script to keep the same key when moving files from disk to a bucket.
export async function saveFileAtKey({ key, buffer }) {
  await put(key, buffer);
  return { key, url: `${BASE_URL}/${key}` };
}

// Only deletes files this driver created. Any other URL (for example a hotlinked cover) is left alone.
export async function deleteFile(url) {
  if (!url || !url.startsWith(`${BASE_URL}/`)) return false;

  let key;
  try {
    key = decodeURIComponent(url.slice(BASE_URL.length + 1));
  } catch {
    return false;
  }

  if (useS3) {
    if (key.includes('..')) return false;
    try {
      const { DeleteObjectCommand } = await import('@aws-sdk/client-s3');
      await (await client()).send(new DeleteObjectCommand({ Bucket: env.S3_BUCKET, Key: key }));
      return true;
    } catch {
      return false;
    }
  }

  const target = path.resolve(UPLOAD_ROOT, key);
  if (!target.startsWith(UPLOAD_ROOT + path.sep)) return false;

  try {
    await fs.unlink(target);
    return true;
  } catch {
    return false;
  }
}
