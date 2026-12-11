// Usage: npm run import:gutenberg -- --limit=20 --lang=en --topic=romance
//   --limit=50           how many books to import (default 50). Keep it small: Gutenberg is for human visitors.
//   --lang=en            Gutenberg language code (default en)
//   --topic=love         only books whose subject or bookshelf matches this phrase
//   --search="austen"    search author names and titles
//   --delay=2000         milliseconds to wait between downloads
//   --max-death-year=1955  only authors (and translators) who died by this year
//   --dry-run            show what would be imported without downloading anything
//
// If Gutenberg refuses a request (HTTP 503, 429 or 403) the import stops straight away.
// Wait a few hours before trying again, or download EPUBs by hand and use `npm run import:folder`.
import { parseArgs } from 'node:util';
import { connectDb, disconnectDb } from '../src/config/db.js';
import { importFromGutendex } from '../src/services/importService.js';

const { values } = parseArgs({
  options: {
    limit: { type: 'string', default: '50' },
    lang: { type: 'string', default: 'en' },
    topic: { type: 'string' },
    search: { type: 'string' },
    delay: { type: 'string', default: '2000' },
    'max-death-year': { type: 'string', default: '1955' },
    'dry-run': { type: 'boolean', default: false },
  },
});

const limit = Number.parseInt(values.limit, 10);
const delayMs = Number.parseInt(values.delay, 10);
const maxDeathYear = Number.parseInt(values['max-death-year'], 10);

if (![limit, delayMs, maxDeathYear].every(Number.isInteger) || limit < 1) {
  console.error('--limit, --delay and --max-death-year must be whole numbers (limit at least 1).');
  process.exit(1);
}

await connectDb();

try {
  const stats = await importFromGutendex({
    limit,
    languages: values.lang,
    topic: values.topic,
    search: values.search,
    delayMs,
    maxDeathYear,
    dryRun: values['dry-run'],
    onProgress: ({ title, genre, dryRun }) => console.log(`${dryRun ? 'would import' : 'imported'}: ${title} [${genre}]`),
  });
  console.log('\nDone:', JSON.stringify(stats, null, 2));

  if (stats.stopped) {
    console.log(
      `\nStopped early: ${stats.stopped}\n` +
        'Do not keep retrying. Wait a few hours, then try a smaller --limit.\n' +
        'Or download a few EPUBs by hand from gutenberg.org into a folder and run:\n' +
        '  npm run import:folder -- ./epubs --confirm-public-domain',
    );
    process.exitCode = 1;
  }
} catch (err) {
  console.error('Import stopped:', err.message);
  process.exitCode = 1;
} finally {
  await disconnectDb();
}
