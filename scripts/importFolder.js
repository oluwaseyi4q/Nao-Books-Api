// Imports EPUB files you downloaded yourself. Details and cover are read from inside each file.
//
// Usage: npm run import:folder -- ./epubs --confirm-public-domain
//   --genre=romance            use this genre for every book (default: guessed from the book's subjects)
//   --age-rating=teen          kids | teen | adult (default: guessed)
//   --lang=en                  override the language (default: read from the file)
//   --confirm-public-domain    REQUIRED. You confirm these books are public domain or you have the right to publish them
//   --dry-run                  show what would be imported without saving anything
import fs from 'node:fs/promises';
import { parseArgs } from 'node:util';
import { AGE_RATINGS, GENRE_SLUGS } from '../src/constants.js';
import { connectDb, disconnectDb } from '../src/config/db.js';
import { importFolder } from '../src/services/folderImportService.js';

const { values, positionals } = parseArgs({
  allowPositionals: true,
  options: {
    genre: { type: 'string' },
    'age-rating': { type: 'string' },
    lang: { type: 'string' },
    'confirm-public-domain': { type: 'boolean', default: false },
    'dry-run': { type: 'boolean', default: false },
  },
});

const fail = (message) => {
  console.error(message);
  process.exit(1);
};

const dir = positionals[0];
if (!dir) fail('Usage: npm run import:folder -- <folder> --confirm-public-domain [--genre=romance] [--dry-run]');
if (values.genre && !GENRE_SLUGS.includes(values.genre)) fail(`--genre must be one of: ${GENRE_SLUGS.join(', ')}`);
if (values['age-rating'] && !AGE_RATINGS.includes(values['age-rating'])) fail(`--age-rating must be one of: ${AGE_RATINGS.join(', ')}`);
if (values.lang && !/^[a-z]{2,3}$/.test(values.lang)) fail('--lang must be a language code like en, yo, ha, ig');
if (!values['dry-run'] && !values['confirm-public-domain']) {
  fail(
    'Add --confirm-public-domain to confirm these books are public domain (or that you have the right to publish them).\n' +
      'Imported books go live immediately. Use --dry-run to preview first.',
  );
}

try {
  if (!(await fs.stat(dir)).isDirectory()) fail(`${dir} is not a folder`);
} catch {
  fail(`Cannot find folder: ${dir}`);
}

await connectDb();

try {
  const stats = await importFolder({
    dir,
    genre: values.genre,
    ageRating: values['age-rating'],
    language: values.lang,
    dryRun: values['dry-run'],
    onProgress: (p) => {
      if (p.error) console.log(`FAILED   ${p.file}: ${p.error}`);
      else if (p.skipped) console.log(`skipped  ${p.file} (${p.skipped})`);
      else console.log(`${p.dryRun ? 'would import' : 'imported'}  ${p.title} by ${p.author} [${p.genre}]${p.cover ? '' : ' (no cover found)'}`);
    },
  });
  console.log('\nDone:', JSON.stringify(stats, null, 2));
} catch (err) {
  console.error('Import stopped:', err.message);
  process.exitCode = 1;
} finally {
  await disconnectDb();
}
