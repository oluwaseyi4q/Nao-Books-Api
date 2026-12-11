# Hosting Nao Books on Render

Three pieces: the database (MongoDB Atlas), file storage (Cloudflare R2) and two Render services
(this API, and the website from `nao-books-web`). All have free tiers.

Why a bucket: Render's disk is wiped on every deploy and restart, so uploaded books would vanish.
Files go to R2 instead. R2 needs a card on file but the free 10 GB will not be touched for a long time.

## 1. Database: MongoDB Atlas
1. Create a free M0 cluster at mongodb.com/atlas.
2. Database Access: add a user with a password (letters and digits only, it goes in a URL).
3. Network Access: add `0.0.0.0/0` (Render's free IPs change).
4. Connect, Drivers: copy the connection string and add the database name:
   `mongodb+srv://USER:PASSWORD@cluster0.xxxxx.mongodb.net/nao-books?retryWrites=true&w=majority`

## 2. Storage: Cloudflare R2
1. Cloudflare dashboard, R2, create a bucket called `nao-books`.
2. Bucket, Settings, Public access: enable the `r2.dev` address. Copy it: this is `S3_PUBLIC_URL`.
3. Bucket, Settings, CORS policy: paste this (replace the site address once you know it):
```json
[
  {
    "AllowedOrigins": ["https://nao-books.vercel.app"],
    "AllowedMethods": ["GET", "HEAD"],
    "AllowedHeaders": ["*"],
    "MaxAgeSeconds": 86400
  }
]
```
   Without it the reader cannot load books and offline saving fails.
4. R2, Manage API tokens, create a token with Object Read and Write on that bucket.
   Copy the Access Key ID, Secret Access Key and the S3 endpoint (`https://<account-id>.r2.cloudflarestorage.com`).

## 3. Put the code on GitHub
Two repositories: `nao-books-api` and `nao-books-web`. Do not commit `.env` or `node_modules`
(`.gitignore` already covers both).

## 4. Deploy the API
1. Render, New, Blueprint, pick the `nao-books-api` repo. It reads `render.yaml`.
2. Fill the values it asks for:
   - `MONGODB_URI`: from step 1
   - `API_PUBLIC_URL`: `https://nao-books-api.onrender.com` (use the address Render shows for the service)
   - `CLIENT_URL`: `https://nao-books.vercel.app` (the website you create next)
   - `S3_*`: from step 2
   - `OPEN_LIBRARY_CONTACT`: your email
3. When it is live, open `https://nao-books-api.onrender.com/health`. It should say `"db": true`.

## 5. The website (Vercel)
The website is already on Vercel (`https://nao-books.vercel.app`). `nao-books-web/vercel.json` sends `/api` to your API, so the browser only talks to one address and the login cookie works.
1. If your API address is not `https://nao-books-api.onrender.com`, edit it in `vercel.json`.
2. Push, and Vercel redeploys. Leave `VITE_API_URL` unset in Vercel.
3. In Render set `CLIENT_URL=https://nao-books.vercel.app`, and in the R2 CORS policy use the same address.

## 6. Fill it with books and make yourself admin
Run these on your computer, with the production `MONGODB_URI` and the `S3_*` values in your local `.env`
(back up the old `.env` first). Files then go straight to the bucket.
```
npm run admin:create -- "Your Name" you@example.com "a-strong-password"
npm run import:gutenberg   # or import:folder
```
To move the books you already imported locally: set `STORAGE_DRIVER=s3` and the `S3_*` values, keep your old
local `API_PUBLIC_URL`, point `MONGODB_URI` at the database that holds those books and run `npm run files:to-bucket`.
If you want the same books in the new Atlas database, import them again with the commands above instead.

## 7. Keep adding books automatically
`.github/workflows/import-books.yml` runs the Gutenberg importer every third day and adds 10 new public-domain
books. It skips books already imported, so each run only adds new ones. Files go to R2 and records to Atlas.
1. Push the API repo to GitHub.
2. Repository, Settings, Secrets and variables, Actions: add `MONGODB_URI`, `S3_ENDPOINT`, `S3_BUCKET`,
   `S3_ACCESS_KEY_ID`, `S3_SECRET_ACCESS_KEY`, `S3_PUBLIC_URL`, `OPEN_LIBRARY_CONTACT`.
3. Actions tab, Import books, Run workflow to test it (set a topic if you want, for example `poetry`).
Keep the numbers small. Gutenberg is run for readers, and the importer stops by itself if it is refused.
Why not a Render cron job: they are paid only, and GitHub Actions does the same for free.
New books land as published; check the genres in the admin panel now and then, since they are guessed from subjects.

## Things to know
- The free API service sleeps after 15 minutes without visits. The first request after that takes about a minute.
  Paid plans (from $7 a month) stay awake.
- Offline reading and "Install app" need HTTPS. Render gives you that.
- Changing `S3_PUBLIC_URL` later means the stored book addresses are wrong. Pick it once (a custom domain on the bucket is best).
- Before opening writer submissions to the public, revisit the epubjs/xmldom advisory and add a password reset email.
