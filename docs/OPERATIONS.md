# Running the site: monitoring, staging, images, security (Phase 3)

Fix-list items #114–#122. Everything here is optional to switch on, but do the **security checklist** before launch.

## #114 Error and uptime monitoring

- **Uptime:** make a free account on uptimerobot.com, add an HTTPS monitor for `https://techfamilyhub.com/api/v1/health`
  every 5 minutes. You get an email (or Telegram) when the site is down.
- **Errors:** make a free project on sentry.io (platform: FastAPI), copy its DSN into `SENTRY_DSN` in `.env.production`,
  restart. Every crash is then emailed with the page and the error. Personal data is not sent.

## #115 Backups

`scripts/backup-db.sh` makes a checked, compressed database dump, keeps 14 days and can copy each dump to cloud storage:

1. `apt install rclone`, then `rclone config` and add a Google Drive remote called `gdrive`.
2. Put `RCLONE_REMOTE=gdrive:thf-backups` in `scripts/backup.env` (with `USE_DOCKER=1` on the Docker server).
3. Cron line: see `DEPLOYMENT.md`.

**Restore test once a month:** restore the newest dump into a throwaway database (steps in `BACKUP_RESTORE.md`,
"Try a backup without touching the real database") and check the member count.

## #116 Visitor numbers without tracking (Umami)

Umami counts visits without cookies or personal data. Either use Umami Cloud's free plan or run it on the same server.
Then set, before building the website:

```
NEXT_PUBLIC_UMAMI_SRC=https://cloud.umami.is/script.js
NEXT_PUBLIC_UMAMI_WEBSITE_ID=<your website id>
```

The site adds the script and allows it in the security policy automatically. Empty = off.

## #117 Shared rate limits (Redis)

With one server, the built-in memory limiter is enough. With several servers or many workers, add Redis
(`docker run -d --name redis --restart unless-stopped redis:7-alpine` or a `redis` service in the compose file) and set
`REDIS_URL=redis://redis:6379/0`. If Redis stops, the site keeps working with the memory limiter.

## #118 Background jobs

Slow work (the Facebook auto-post now, emails later) runs after the answer is sent (`backend/app/core/tasks.py`), so
nobody waits for it. When email sending is added, the same `spawn(...)` calls can move to an ARQ worker with Redis.

## #119 Automatic checks on GitHub

`.github/workflows/ci.yml` runs on every push: backend tests on a real PostgreSQL, linting, the website type-check and
build, and dependency audits. Push the project to a **private** GitHub repository and the checks start by themselves.
A red cross means: don't deploy that version.

## #120 Staging (test copy of the site)

A second copy at `staging.techfamilyhub.com`, for trying changes before they go live:

1. In your DNS add an `A` record `staging` pointing to the same server (or a second small VPS).
2. Copy the project to `/opt/techfamilyhub-staging`, copy `.env.production` to `.env.staging` and change:
   `DOMAIN=staging.techfamilyhub.com`, new passwords and a new `SECRET_KEY`.
3. Start it with a different project name so it gets its own database and volumes:
   `docker compose -p thf-staging -f docker-compose.prod.yml --env-file .env.staging up -d --build`
   (on one server, change the Caddy ports or put both sites in one Caddyfile).
4. Never copy real members' data into staging; use `seed_admin.py --demo` there.

## #121 Images and CDN

- Uploaded photos are already checked, resized and saved as **WebP** by the backend (much lighter than JPG/PNG).
- Public files are sent with a one-year cache header (a file's address never changes when it is replaced), so browsers
  and a CDN keep them.
- **Cloudflare (free):** add the domain to Cloudflare, switch the nameservers, keep the orange cloud on, SSL mode
  "Full (strict)". Static files and photos are then served from Cloudflare's servers in Pakistan and nearby.
  Private files (CVs, documents) are sent with `no-store` and are never cached.

## #122 Security checklist before launch

- [ ] `.env.production` has long random passwords and `SECRET_KEY`; the file is not in Git or in any zip.
- [ ] HTTPS only; `COOKIE_SECURE=true` (set by the compose file).
- [ ] Admins and companies are encouraged to turn on **two-factor login** (a reminder shows after login; it is optional,
      Fix List 2 #3). `REQUIRE_2FA_STAFF=true` would force it again.
- [ ] Security headers: check `https://securityheaders.com/?q=techfamilyhub.com` (expect A). The site sends CSP,
      HSTS, X-Frame-Options, nosniff, Referrer-Policy, Permissions-Policy (camera only for QR check-in) and COOP.
- [ ] Uploads: only images, PDF and Word files are accepted, checked by their content (not the file name), size-limited,
      images re-encoded; CVs and company documents are private (only the owner, admins and companies the member applied to).
- [ ] Permissions: each admin only has the areas they need (Team / Admins).
- [ ] Dependencies: `pip-audit -r backend/requirements.txt` and `npm audit --omit=dev` (CI runs both) show no high issues.
- [ ] Database: the API uses the limited `thf_app` role; port 5432 is not open to the internet.
- [ ] Backups run and one restore was tested.
- [ ] Rate limits: login, sign-up, 2FA, uploads and posting are limited per IP.
