# Phase 2 update (9 Dec 2026)

## How to update an existing installation

1. Back up the database first (see `BACKUP_RESTORE.md`).
2. Backend:
   ```bash
   cd backend
   pip install -r requirements.txt
   python -m alembic upgrade head
   ```
   Migration `0003` adds admin permissions and the activity log. Every existing admin account becomes a **Super Admin** automatically.
3. Frontend:
   ```bash
   cd frontend
   npm install
   npm run build
   ```
4. Restart the API and the website.

Your `.env` files are **not** in the zip. Keep your own copies.

## What's new

- **Team / Admins** (`/admin/team`, Super Admin only): add Kamran, Sudais and Sameer as admins, each with their own login.
  Tick what each one can manage: Opportunities, Companies, Members, CSV export, Reports, Messages, Announcement bar.
  Reset password, suspend or remove an admin. The Super Admin can't be changed or removed.
- **Activity log** (`/admin/activity`, Super Admin only): every admin action with name, time and what changed.
- **Admin overview graphs**: new members in the last 30 days, top cities, top fields, opportunities by type. Each graph has a "Show as table" view.
- **Bulk approve / reject** on the Opportunities review page: tick several posts and approve or reject them together (reject needs a reason).
- **Company analytics**: "My posts" now shows apply clicks and saves for each post.
- **Hosting files**: `docker-compose.prod.yml`, Dockerfiles, Caddy config and `.env.production.example`. Step-by-step guide in `DEPLOYMENT.md`.

## Hosting

This site needs a server that can run Node.js, Python and PostgreSQL. A small VPS (2 GB RAM) with Docker is the simplest; follow `DEPLOYMENT.md`.
Ordinary shared cPanel hosting usually can't run it.

## Not done (skipped)

Email-based features (verification, notifications, job alerts, newsletter, reset-password email) are skipped for now, as requested.
