# Phase 3 update (9 Dec 2026)

Phase 3 finishes every remaining item on the fix list, except the ones that need an email service (skipped on Saqib's
instruction until a Brevo account exists): #7 (email change), #10, #16 (email part), #29 (email part), #47, #50, #52,
#94, #109, #126.

## How to update an existing installation

1. Back up the database first (see `BACKUP_RESTORE.md`).
2. Backend:
   ```bash
   cd backend
   pip install -r requirements.txt
   python -m alembic upgrade head
   ```
   Migrations `0004` to `0012` add the new tables (career profile, files, messages, companies, applications, skill tests,
   community, events, content, freelance, security). Existing data is kept. Old job click counts are copied over.
3. Make the uploads folder (photos, CVs, company documents). It must **not** be inside a public web folder:
   ```bash
   mkdir -p backend/uploads        # or set UPLOAD_DIR to another private folder
   ```
   With Docker, `docker-compose.prod.yml` now keeps uploads in their own volume (`uploads`).
4. Frontend:
   ```bash
   cd frontend
   npm install
   npm run build
   ```
5. Add the new settings to your `.env` (see `backend/.env.example`, all optional except `API_PUBLIC_URL`):
   `API_PUBLIC_URL`, `UPLOAD_DIR`, `GOOGLE_CLIENT_ID/SECRET`, `LINKEDIN_CLIENT_ID/SECRET`, `FACEBOOK_PAGE_ID/TOKEN`,
   `SENTRY_DSN`, `REDIS_URL`, `REQUIRE_2FA_STAFF`. Website: `NEXT_PUBLIC_UMAMI_SRC`, `NEXT_PUBLIC_UMAMI_WEBSITE_ID`.
6. Restart the API and the website.
7. Log in as Super Admin. You are asked to turn on **two-factor login** first (admins and companies must, #48):
   scan the QR code with Google Authenticator or Microsoft Authenticator and **save the recovery codes**.

Your `.env` files are **not** in the zip. Keep your own copies.

## Keys you can add later

| Feature | Where to get it | Setting |
| --- | --- | --- |
| Continue with Google (#41) | Google Cloud Console → APIs & Services → Credentials → OAuth client (Web). Redirect URL: `https://techfamilyhub.com/api/v1/auth/oauth/google/callback` | `GOOGLE_CLIENT_ID`, `GOOGLE_CLIENT_SECRET` |
| Continue with LinkedIn (#41) | LinkedIn Developers → app → product "Sign In with LinkedIn using OpenID Connect". Redirect URL: `.../oauth/linkedin/callback` | `LINKEDIN_CLIENT_ID`, `LINKEDIN_CLIENT_SECRET` |
| Facebook auto-post (#124) | A Page access token with `pages_manage_posts` | `FACEBOOK_PAGE_ID`, `FACEBOOK_PAGE_TOKEN` |
| Error alerts (#114) | sentry.io (free) | `SENTRY_DSN` |
| Visitor numbers (#116) | Umami | `NEXT_PUBLIC_UMAMI_SRC`, `NEXT_PUBLIC_UMAMI_WEBSITE_ID` |
| YouTube link (#3) | — | Admin → Content → Site texts (no code) |

Without a key the feature simply stays hidden.

## What's new

### Members and profiles
- **Career Profile** (#35): education, experience, certificates, projects, honours, skills with levels, languages, CV upload,
  profile photo; **profile strength** bar (#23); **Resume builder** with three designs, print/PDF and Word download.
- **Public profile** `techfamilyhub.com/u/<username>` with QR code (#55), weekly profile views (#56), status
  "Open to work / Hiring / Freelance" (#54), **endorsements** (#58), **recommendations** (#59), verified member badge (#18).
- **Members directory** and **Find Talent** filters (#11, #25), **alumni by university** (#61), member spotlight on the home page (#60),
  freelancer profile section with rating, services and availability (#24, #99).
- **Download my data** (#51) now includes career, community, events and freelance data.

### Companies and jobs
- **Company profile form** (#40) with registration documents, authorization letter, office photos, admin checklist and
  verification call; public **company page** (#32) with culture and team photos (#105), follow (#57 #74), reviews (#132).
- **Recruiters** (#101): several logins for one company. **Talent list** (#102) and private **candidate notes** (#103).
- Jobs: work mode, salary, hiring process and interview mode (#66 #43), new types incl. scholarships, competitions,
  fellowships, open source and **campus hiring drives** (#37 #104), templates (#72), duplicate (#73), featured / pinned (#69),
  similar jobs (#67), **saved searches** (#68), **jobs by city map** (#70), abroad filter (#71), **jobs for you** (#23),
  RSS feed `/opportunities/rss.xml` (#125), WhatsApp share text (#123), Facebook auto-post (#124).
- **Apply on the site + application tracker** (#65): applicants list with statuses, member's "My applications".
- **Watch list** of removed scammers, private to admins (#131).

### Messages and notifications
- **Bell notifications** (#34) and **in-site messaging** (#42): companies and clients start conversations, members reply;
  members can message each other after a connection (mentorship, team-up, groups, freelance); report a conversation.

### Skill tests (#43)
- Tests made by the team or by companies (approved by admins), timer, pass mark, badges on profiles; a job can require a test.

### Community
- Q&A with accepted answers (#33), forums (#88), project showcase (#13), team-up board (#36), success stories (#25),
  company reviews (#132), feedback box (#93), polls (#89), **groups** for study, city chapters and the Women in Tech circle
  with approval (#81 #87 #91), **points and leaderboard** (#38), invite links (#45), **ambassadors** (#44), **mentorship** (#17).
- Moderation: reports, auto-hide after 3 reports, admin Community page.

### Events (#12)
- Registration, seats, volunteers (#90), **QR check-in** with the phone camera (#84), "Add to calendar" (#85),
  photo gallery (#86), **certificates** with a public verify page (#76), recordings (#78), **hackathons** with teams,
  submissions, judges and results (#83).

### Learning and content
- `/learn`: **roadmaps** with progress ticks (#75), free resources (#77), project ideas (#79), open-source issues (#80),
  blog (#14), tech news digest (#82), session recordings. **Partners** page and home strip (#39).
- **Admin → Content** (#106): edit all of the above, the FAQ, home page heading and text, footer note, YouTube link,
  and **maintenance mode** (#111: visitors see "back soon", admins keep working).

### Freelance (`/freelance`)
- **Client projects** checked by the team, **proposals** with price and days, hire / shortlist / decline (#95 #96),
  **fixed-price services (gigs)** with sample pictures and requests (#97), **reviews from both sides** after the work (#98),
  **availability calendar** (#99), **invoice generator** with print / PDF (#100). Admin → Freelance approves projects.

### Security and accounts
- **Two-factor login** (#48): required for admins and companies, optional for members; recovery codes.
- **Active sessions** (#49): see your devices and log out of one or all others (Settings).
- **Continue with Google / LinkedIn** (#41): one-click login; new people still choose their role and fill the short form;
  an existing account with the same email is linked, not duplicated.

### Admin
- **Waiting for you** on the admin overview (#107): one place with counts and links for jobs, client projects, companies,
  reports (jobs, messages, community), tests, posts, mentors, ambassadors and contact messages.
- **Monthly report** (#110): members, jobs, applications, events, community, growth; print or save as PDF.
- Reports page now has **Message reports** too. New admin areas: Community, Content (permissions on Team / Admins).

### Site-wide
- **Urdu** (#20): English / اردو switch in the header, right-to-left layout and the Noto Nastaliq Urdu font. All
  translated text is in one file, `frontend/src/lib/i18n/dictionaries.ts`. Translated now: menu, footer, home page,
  login and sign-up headings. Other pages stay in English until their text is added to that file (same keys in `en` and `ur`).
- **Display settings** in the footer (#128 #129): low-data mode (hides pictures and animations), bigger text,
  high contrast, reduce motion, underline links.
- **Install as an app** (#46): manifest, icons and an offline page; phones offer "Add to Home Screen".
- **Footer logos** with brand colours on hover (#5).
- Technical (#114–#122): optional Sentry and Umami, Redis rate limits, background jobs, GitHub Actions CI, backup script
  `scripts/backup-db.sh`, staging guide, image caching / CDN notes, security checklist. See `OPERATIONS.md`.

## Hosting

This site needs a server that can run **Node.js 20, Python 3.12+ and PostgreSQL 16**. A small VPS (2 GB RAM) with Docker
is the simplest; follow `DEPLOYMENT.md`. Ordinary shared cPanel hosting usually can't run it. cPanel works only if your
plan has "Setup Node.js App", "Setup Python App" **and** PostgreSQL 16 (ask the host before buying).

## Tests

Backend: 67 automated tests pass (`pytest`), including new ones for career, jobs, tests, community, events, content,
freelance and security. Website: type-check, lint and production build pass.
