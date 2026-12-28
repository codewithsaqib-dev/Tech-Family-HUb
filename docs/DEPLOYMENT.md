# Putting Tech Family Hub online

## What kind of hosting you need

This website is three programs that must run all the time:

1. **PostgreSQL 16** (the database)
2. **FastAPI** (Python backend)
3. **Next.js** (Node.js website)

**Ordinary shared hosting (cPanel, the kind used for WordPress or PHP sites) usually cannot run this.**
It normally has no PostgreSQL and does not allow Python and Node.js programs to run all the time.
Check with your host before paying; if they only offer cPanel with PHP/MySQL, use a VPS instead.

**Recommended: a small Linux VPS** (Ubuntu 24.04, 2 GB RAM, 1-2 CPU, 40+ GB disk). Hostinger VPS,
DigitalOcean, Contabo, Hetzner and similar providers all work. You get full control, and the files in this
project set everything up with Docker, including a free HTTPS certificate.

## One-time setup on an Ubuntu VPS

1. **Domain:** in your domain's DNS, create two **A records** pointing to the VPS IP address:
   `techfamilyhub.com` and `www.techfamilyhub.com`. Wait until they resolve (can take up to a few hours).

2. **Connect and install Docker** (from your computer: `ssh root@YOUR_SERVER_IP`):
   ```
   apt update && apt upgrade -y
   curl -fsSL https://get.docker.com | sh
   ufw allow OpenSSH && ufw allow 80 && ufw allow 443 && ufw --force enable
   ```

3. **Upload the project** (unzip it on your computer first, then from the project folder):
   ```
   scp -r ./ root@YOUR_SERVER_IP:/opt/techfamilyhub
   ```
   Or upload the zip with FileZilla / WinSCP and `unzip` it into `/opt/techfamilyhub`.

4. **Settings:**
   ```
   cd /opt/techfamilyhub
   cp .env.production.example .env.production
   nano .env.production
   ```
   Fill every value. For passwords and `SECRET_KEY` use long random strings, e.g. run `openssl rand -base64 48`
   once for each. `ADMIN_PASSWORD` is the Super Admin (founder) login.

5. **Start everything:**
   ```
   docker compose -f docker-compose.prod.yml --env-file .env.production up -d --build
   ```
   The first build takes a few minutes. The API applies database migrations by itself on every start.

6. **Create the Super Admin account:**
   ```
   docker compose -f docker-compose.prod.yml --env-file .env.production exec api python scripts/seed_admin.py
   ```
   Do **not** add `--demo` on the live site (that creates sample jobs and test accounts).

7. Open **https://techfamilyhub.com**, log in with `ADMIN_EMAIL` / `ADMIN_PASSWORD`, then go to
   **Team / Admins** and add Kamran, Sudais and Sameer with their own logins.

## Everyday tasks

| Task | Command (run in `/opt/techfamilyhub`) |
| --- | --- |
| See if everything runs | `docker compose -f docker-compose.prod.yml ps` |
| See errors | `docker compose -f docker-compose.prod.yml logs -f api` (or `web`, `caddy`) |
| Restart | `docker compose -f docker-compose.prod.yml --env-file .env.production restart` |
| Install a new version | upload the new files, then run the step 5 command again |

## Backups (do this before launch)

Daily database backup at 2:30 am with `scripts/backup-db.sh` (keeps 14 days, checks every dump, can copy it to
Google Drive with `rclone`):

```
crontab -e
```
add this line:
```
30 2 * * * USE_DOCKER=1 /opt/techfamilyhub/scripts/backup-db.sh >> /var/log/thf-backup.log 2>&1
```

Uploaded files (photos, CVs, company documents) are in the `uploads` Docker volume. Back them up weekly too:

```
0 3 * * 0 docker run --rm -v techfamilyhub_uploads:/u -v /opt/techfamilyhub/backups:/b alpine tar czf /b/uploads-$(date +\%F).tgz -C /u .
```

Copy the `backups` folder off the server regularly (Google Drive, your laptop). How to restore a backup is
explained in `docs/BACKUP_RESTORE.md`. More on monitoring, staging and security: `docs/OPERATIONS.md`.

## Before going live: checklist

- [ ] Real, long passwords and `SECRET_KEY` in `.env.production` (never the example values).
- [ ] `seed_admin.py` run **without** `--demo`.
- [ ] HTTPS works (the padlock shows) and `http://` redirects to `https://`.
- [ ] Log in as Super Admin, add the other founders under **Team / Admins**.
- [ ] Post one real test job from a company account, approve it, check it appears, then close it.
- [ ] Daily backup cron added and one backup file checked.
- [ ] Submit `https://techfamilyhub.com/sitemap.xml` in Google Search Console.
- [ ] Log in as Super Admin: the site asks you to turn on **two-factor login** (#48). Save the recovery codes.
- [ ] Content → Site texts: add the YouTube link, check the home page texts.
- [ ] Optional keys in `.env.production`: Google / LinkedIn sign-in, Facebook auto-post, Sentry (see `PHASE-3-UPDATE.md`).
- [ ] A free UptimeRobot check on `https://techfamilyhub.com/api/v1/health` (alerts you by email if the site goes down).
- [ ] Go through the security checklist in `docs/OPERATIONS.md`.
