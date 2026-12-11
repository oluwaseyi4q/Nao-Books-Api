# Nao Books API

Node 20+ / Express / MongoDB.

## Run

```bash
npm install
cp .env.example .env      # fill in MONGODB_URI, both JWT secrets, OPEN_LIBRARY_CONTACT (your email), API_PUBLIC_URL
npm run admin:create -- "Your Name" you@example.com "a-strong-password"
npm run import:folder -- ./epubs --confirm-public-domain   # add EPUBs you downloaded (see "Adding books")
npm run dev                                      # http://localhost:4000
```
`npm run seed` adds 10 sample titles with no readable file. Use it only to test the catalog pages. Don't use it in production.

## Endpoints (`/api/v1`)

Send the access token as `Authorization: Bearer <token>`. On `401 TOKEN_EXPIRED`, call `/auth/refresh` and retry.
Success: `{ data, meta? }`. Errors: `{ error: { code, message, details? } }`.

### Auth and account
| Method | Path | Notes |
|---|---|---|
| POST | `/auth/register` | `{ name, email, password, role? }` role is `reader` or `writer` |
| POST | `/auth/login` | returns `{ user, accessToken }`, sets refresh cookie |
| POST | `/auth/refresh` | new access token, rotates refresh cookie |
| POST | `/auth/logout` | revokes all refresh tokens for the user |
| GET / PATCH | `/me` | current user / `name, penName, bio, avatar, favoriteGenres` |

### Catalog (public)
| Method | Path | Notes |
|---|---|---|
| GET | `/books` | `q, genre, tag, language, ageRating, progressStatus, sort, page, limit` |
| GET | `/books/:slug` | book details with author |
| GET | `/genres` | genres with counts, `?nonEmpty=true` |
| GET | `/collections/:name` | `trending, new, new-writers, short-reads, kids, featured` |
| GET | `/agreement` | the author agreement text and its `version` |

### Library and reading (Bearer)
| Method | Path | Notes |
|---|---|---|
| GET | `/library` | `?status=saved\|reading\|finished&page=&limit=` |
| GET / PUT / DELETE | `/library/:bookId` | state / save / remove |
| PUT | `/library/:bookId/progress` | `{ location, percent, clientUpdatedAt? }` returns `{ applied, item }` |
| GET | `/books/:bookId/read` | `{ book, fileUrl, progress }` |
| POST | `/books/:bookId/report` | `{ reason: stolen\|plagiarism\|explicit\|hate\|other, details? }` |

| GET / POST | `/library/:bookId/highlights` | list (sorted by position) / create `{ cfiRange, text, note?, color?, chapter?, percent? }`; the same `cfiRange` updates instead of duplicating; max 500 per book |
| PATCH / DELETE | `/library/:bookId/highlights/:id` | `{ note?, color? }` / remove. Colours: gold, red, indigo, green |

Progress rules: newest `clientUpdatedAt` wins across devices; 98% or more is `finished`; the first save adds the book to the library and counts one read. Save every ~10 seconds and on page turn. On tab close use `fetch(..., { keepalive: true })`.

### Discover (search any book via Open Library, not readable in the app)
`GET /discover/search?q=`, `/discover/subjects`, `/discover/subjects/:subject`, `/discover/works/:id`. Cached, throttled to Open Library's limits.

### Writer (role `writer` or `admin`)
| Method | Path | Notes |
|---|---|---|
| POST | `/writer/join` | any signed-in user becomes a writer. Returns a fresh `accessToken` to use straight away |
| GET / POST | `/writer/books` | list your books (`?status=`) / create a draft |
| GET / PATCH / DELETE | `/writer/books/:id` | read / edit (draft or rejected only) / soft delete |
| PUT | `/writer/books/:id/cover` | multipart field `cover`: JPG, PNG or WebP, max 2 MB |
| PUT | `/writer/books/:id/file` | multipart field `file`: EPUB, max 15 MB |
| POST | `/writer/books/:id/submit` | `{ acceptAgreement: true, agreementVersion }` needs a 50+ char description, cover and EPUB |
| POST | `/writer/books/:id/unpublish` | published or pending back to draft |
| GET | `/writer/stats` | reads, readers, finished, completion rate per book |

Status flow: `draft -> pending -> published | rejected`. A rejected book can be edited and resubmitted. An admin can move a published book to `taken_down`, and the writer can't undo that.

### Admin (role `admin`)
| Method | Path | Notes |
|---|---|---|
| GET | `/admin/summary` | `{ pendingBooks, openReports }` for dashboard badges |
| GET | `/admin/books` | `?status=pending` (default, oldest first), also `published, rejected, taken_down, draft` |
| GET | `/admin/books/:id` | full record with author and open report count |
| POST | `/admin/books/:id/approve` | pending to published |
| POST | `/admin/books/:id/reject` | `{ reason }` shown to the writer |
| POST | `/admin/books/:id/takedown` | `{ reason }` published to taken_down, closes open reports |
| POST | `/admin/books/:id/restore` | taken_down to published |
| GET | `/admin/reports` | `?status=open` (default) |
| POST | `/admin/reports/:id/resolve` | `{ action: dismiss\|takedown, note? }` |
| GET | `/admin/users?q=` | find users by email or name |
| PATCH | `/admin/users/:id/role` | `{ role }`. You can't change your own role |

## Adding books

**Best way: import EPUB files you downloaded yourself.** Download a few from gutenberg.org (or Standard Ebooks) the normal way, into a folder, then:

```bash
npm run import:folder -- ./epubs --dry-run                       # preview: shows title, author, genre, cover
npm run import:folder -- ./epubs --confirm-public-domain         # import for real
npm run import:folder -- ./epubs --genre=romance --confirm-public-domain
```
- Title, author, language, description, subjects and the cover are read from inside each EPUB.
- `--confirm-public-domain` is required. Imported books go live immediately, so only use books that are public domain or that you have the right to publish. Gutenberg books by authors who died after 1955 may still be protected in Nigeria (life plus 70 years).
- Running it again is safe: files already imported (matched by file hash) are skipped.
- Genres are guessed from subjects when you don't pass `--genre`.

**Automatic import from Project Gutenberg (small batches only):**
```bash
npm run import:gutenberg -- --limit=20 --dry-run
npm run import:gutenberg -- --limit=20
```
Gutenberg says its website is for human visitors and that automated access can get an IP blocked. This importer is slow and stops at the first refusal (HTTP 503, 429 or 403) instead of retrying. A 503 with the message "Response object too large" is different: that is one big file the Gutenberg cache won't serve. The importer then tries the smaller no-images edition, and skips that book if it is still too large, without stopping.
Any other 503, 429 or 403 is treated as a real refusal: **stop and wait a few hours**, then use a smaller `--limit` or switch to `import:folder`.
Only books Gutendex marks as public domain are taken, and authors and translators must have died by 1955 (`--max-death-year`).

## Files and storage

Uploads go to `UPLOAD_DIR` (default `./uploads`) and are served at `API_PUBLIC_URL/files/...`.
All file handling is in `src/services/storageService.js` (`saveFile`, `deleteFile`). To move to S3 or Cloudinary, change those two functions only.
On hosts with a temporary disk (Render free tier, Heroku), local files disappear on redeploy. Mount a persistent disk or switch the storage service before launch.
Uploads are checked by their bytes, not their filename, so a renamed file is rejected.

**Reader security:** EPUB files can contain scripts. When you build the reader, keep epub.js in its default sandboxed iframe with scripted content disabled. Never turn on `allowScriptedContent` for writer-uploaded books.

## Before opening to the public

- `src/content/authorAgreement.js` is a template. Have a Nigerian lawyer review it, and bump `AGREEMENT_VERSION` in `src/constants.js` whenever the wording changes.
- Review every submission for plagiarism before approving. Keep the report and takedown flow working.
- Add your Terms and Privacy Policy pages in the frontend (Nigeria's NDPA applies to user data).

## Layout

`routes -> controllers -> services -> models`. Business logic lives in `src/services`.
`getReadUrl()` in `src/services/readService.js` is the only place that decides how a reader gets a book file.
