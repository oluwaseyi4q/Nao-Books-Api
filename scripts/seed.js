// Sample public-domain titles so the catalog endpoints have something to return.
// Metadata only (no cover or EPUB file). Real content comes from the Gutendex import and writer uploads.
// Safe to re-run: books are matched on (source, sourceId).
import { connectDb, disconnectDb } from '../src/config/db.js';
import { Book } from '../src/models/Book.js';
import { slugify } from '../src/utils/slugify.js';

const SAMPLES = [
  { title: 'Pride and Prejudice', authorName: 'Jane Austen', genre: 'romance', tags: ['classic', 'regency', 'enemies to lovers'], ageRating: 'teen', wordCount: 122000, readCount: 940, featured: true, description: 'Elizabeth Bennet and the proud Mr. Darcy misjudge each other in a story of manners, money and marriage.' },
  { title: 'The Adventures of Sherlock Holmes', authorName: 'Arthur Conan Doyle', genre: 'thriller', tags: ['classic', 'detective', 'short stories'], ageRating: 'teen', wordCount: 104000, readCount: 820, description: 'Twelve cases from the famous detective of Baker Street, narrated by his friend Dr. Watson.' },
  { title: 'Frankenstein', authorName: 'Mary Shelley', genre: 'horror', tags: ['classic', 'gothic', 'science'], ageRating: 'teen', wordCount: 75000, readCount: 610, description: 'A young scientist creates life and then cannot face what he has made.' },
  { title: 'Dracula', authorName: 'Bram Stoker', genre: 'horror', tags: ['classic', 'gothic', 'vampires'], ageRating: 'teen', wordCount: 160000, readCount: 700, description: 'A group of friends unites against an ancient vampire who has come to England.' },
  { title: 'The Time Machine', authorName: 'H. G. Wells', genre: 'fantasy', tags: ['classic', 'sci-fi', 'time travel'], ageRating: 'teen', wordCount: 32000, readCount: 505, description: 'An inventor travels to the year 802,701 and finds a future that is not what he hoped for.' },
  { title: 'As a Man Thinketh', authorName: 'James Allen', genre: 'self-help', tags: ['classic', 'mindset', 'short read'], ageRating: 'teen', wordCount: 7000, readCount: 1210, featured: true, description: 'A short, influential essay on how thoughts shape character and circumstances.' },
  { title: 'The Art of War', authorName: 'Sun Tzu', genre: 'business', tags: ['classic', 'strategy', 'leadership'], ageRating: 'teen', wordCount: 13000, readCount: 880, description: 'Ancient Chinese principles of strategy that leaders still apply to competition and conflict.' },
  { title: "Aesop's Fables", authorName: 'Aesop', genre: 'kids', tags: ['classic', 'moral tales', 'animals'], ageRating: 'kids', wordCount: 20000, readCount: 1500, featured: true, description: 'Short animal tales, each ending in a lesson.' },
  { title: 'Alice\'s Adventures in Wonderland', authorName: 'Lewis Carroll', genre: 'kids', tags: ['classic', 'fantasy', 'nonsense'], ageRating: 'kids', wordCount: 27000, readCount: 760, description: 'Alice follows a white rabbit down a hole into a world where nothing makes sense.' },
  { title: 'A Christmas Carol', authorName: 'Charles Dickens', genre: 'drama', tags: ['classic', 'ghost story', 'redemption'], ageRating: 'teen', wordCount: 29000, readCount: 430, description: 'Three ghosts visit the miser Ebenezer Scrooge in one long Christmas Eve night.' },
];

await connectDb();

const ops = SAMPLES.map(({ readCount, ...book }) => {
  const slug = slugify(book.title);
  return {
    updateOne: {
      filter: { source: 'seed', sourceId: slug },
      update: {
        $set: {
          ...book,
          slug,
          source: 'seed',
          sourceId: slug,
          language: 'en',
          status: 'published',
          progressStatus: 'completed',
          license: 'public-domain',
          publishedAt: new Date(),
        },
        $setOnInsert: { readCount },
      },
      upsert: true,
    },
  };
});

const result = await Book.bulkWrite(ops);
console.log(`Seed done: ${result.upsertedCount} added, ${result.modifiedCount} updated.`);

await disconnectDb();
