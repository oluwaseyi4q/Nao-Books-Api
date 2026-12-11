export const ROLES = ['reader', 'writer', 'admin'];

export const GENRES = [
  { slug: 'romance', label: 'Romance' },
  { slug: 'thriller', label: 'Thriller & Mystery' },
  { slug: 'fantasy', label: 'Fantasy & Sci-Fi' },
  { slug: 'horror', label: 'Horror' },
  { slug: 'drama', label: 'Drama & Literary' },
  { slug: 'historical', label: 'Historical Fiction' },
  { slug: 'short-stories', label: 'Short Stories' },
  { slug: 'young-adult', label: 'Teen & Young Adult' },
  { slug: 'self-help', label: 'Self-Help' },
  { slug: 'business', label: 'Business & Finance' },
  { slug: 'biography', label: 'Biography & Memoir' },
  { slug: 'faith', label: 'Faith & Spirituality' },
  { slug: 'health', label: 'Health & Wellness' },
  { slug: 'education', label: 'Education' },
  { slug: 'tech', label: 'Tech & Programming' },
  { slug: 'poetry', label: 'Poetry' },
  { slug: 'kids', label: 'Kids' },
  { slug: 'folktales', label: 'Folktales & Culture' },
];

export const GENRE_SLUGS = GENRES.map((g) => g.slug);

export const AGE_RATINGS = ['kids', 'teen', 'adult'];
// draft -> pending (submitted) -> published | rejected. taken_down = removed by an admin after publishing.
export const BOOK_STATUSES = ['draft', 'pending', 'published', 'rejected', 'taken_down'];
export const REPORT_REASONS = ['stolen', 'plagiarism', 'explicit', 'hate', 'other'];
export const REPORT_STATUSES = ['open', 'dismissed', 'actioned'];
export const WRITER_LICENSES = ['all-rights-reserved', 'cc-by', 'cc-by-sa', 'cc-by-nc', 'cc0'];
export const AGREEMENT_VERSION = '2026-12-v1';
export const PROGRESS_STATUSES = ['ongoing', 'completed'];
export const LIBRARY_STATUSES = ['saved', 'reading', 'finished'];

// Suggested chips for the Discover page. Any subject string also works in /discover/subjects/:subject.
export const DISCOVER_SUBJECTS = [
  { subject: 'fiction', label: 'Fiction' },
  { subject: 'romance', label: 'Romance' },
  { subject: 'thriller', label: 'Thriller' },
  { subject: 'mystery', label: 'Mystery' },
  { subject: 'fantasy', label: 'Fantasy' },
  { subject: 'science fiction', label: 'Science Fiction' },
  { subject: 'horror', label: 'Horror' },
  { subject: 'historical fiction', label: 'Historical Fiction' },
  { subject: 'biography', label: 'Biography' },
  { subject: 'self-help', label: 'Self-Help' },
  { subject: 'business', label: 'Business' },
  { subject: 'religion', label: 'Religion' },
  { subject: 'poetry', label: 'Poetry' },
  { subject: 'african literature', label: 'African Literature' },
  { subject: 'nigeria', label: 'Nigeria' },
  { subject: "children's stories", label: "Children's Stories" },
];
export const BOOK_FORMATS = ['epub', 'chapters'];
export const BOOK_SOURCES = ['writer', 'gutenberg', 'standardebooks', 'storyweaver', 'african-storybook', 'seed', 'other'];
export const HIGHLIGHT_COLORS = ['gold', 'red', 'indigo', 'green'];
export const MAX_HIGHLIGHTS_PER_BOOK = 500;
