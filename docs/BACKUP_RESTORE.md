# Backup and Restore (PostgreSQL 16)

Tested on this project: dump, drop the database, and restore with `--create`. The data, the app role's
privileges and its `statement_timeout`, and the Alembic version all came back.

Backups are written to `./backups` on your computer, which is mounted into the container as `/backups`.
They contain members' personal data: **never commit them** (`backups/` is in `.gitignore`), and keep copies
encrypted and off the server.

## 1. Back up

```bash
mkdir -p backups
docker compose exec -T db pg_dump -U postgres -d techfamilyhub \
  --format=custom --compress=9 \
  --file=/backups/techfamilyhub_$(date +%Y-%m-%d_%H%M).dump
```

- `--format=custom` (`-Fc`): compressed, and lets `pg_restore` pick tables and run in parallel.
- The dump includes the schema, data, indexes, grants to `thf_app`, the `citext` extension and `alembic_version`.
- Roles and passwords are **not** in the dump. They come from `docker/postgres/init/01-roles.sh` and your `.env`.

Check that a dump is readable (it lists its contents):

```bash
docker compose exec -T db pg_restore --list /backups/techfamilyhub_2026-12-06_2100.dump | head
```

## 2. Restore (replaces the whole database)

1. Stop the API so nothing writes during the restore (Ctrl+C in the `uvicorn` terminal).
2. Drop the database and recreate it from the dump:

   ```bash
   docker compose exec -T db psql -U postgres -d postgres -c "DROP DATABASE IF EXISTS techfamilyhub WITH (FORCE);"
   docker compose exec -T db pg_restore -U postgres -d postgres --create --exit-on-error \
     /backups/techfamilyhub_2026-12-06_2100.dump
   ```

   `--create` recreates the database with its owner (`thf_owner`), its `CONNECT` grant to `thf_app`, and the
   per-database role settings (`statement_timeout`, `search_path`).
3. Check it:

   ```bash
   docker compose exec -T db psql -U postgres -d techfamilyhub -c "SELECT count(*) FROM users;"
   cd backend && alembic current      # should print: 0001 (head)
   ```

4. Start the API again.

### Restore into a fresh machine or volume

```bash
docker compose up -d        # first start runs the init script: roles + empty databases
docker compose exec -T db psql -U postgres -d postgres -c "DROP DATABASE techfamilyhub WITH (FORCE);"
docker compose exec -T db pg_restore -U postgres -d postgres --create --exit-on-error /backups/<file>.dump
```

### Try a backup without touching the real database

```bash
docker compose exec -T db psql -U postgres -c "CREATE DATABASE restore_check OWNER thf_owner;"
docker compose exec -T db pg_restore -U postgres -d restore_check --no-owner --role=thf_owner \
  --exit-on-error /backups/<file>.dump
docker compose exec -T db psql -U postgres -d restore_check -c "SELECT count(*) FROM opportunities;"
docker compose exec -T db psql -U postgres -c "DROP DATABASE restore_check;"
```

Do this once a month: a backup is only good if it restores.

## 3. Schedule it (Linux server, daily at 02:30, keep 14 days)

`crontab -e` on the host, then add (adjust the project path):

```cron
30 2 * * * cd /srv/tech-family-hub && docker compose exec -T db pg_dump -U postgres -d techfamilyhub -Fc --compress=9 --file=/backups/techfamilyhub_$(date +\%Y-\%m-\%d).dump && find backups -name 'techfamilyhub_*.dump' -mtime +14 -delete
```

Copy `backups/` off the server every day (another disk, S3-compatible storage, Google Drive).

## 4. Without Docker (pg_dump installed locally or on a managed host)

Use a plain `postgresql://` URL (no `+asyncpg`) for the command-line tools:

```bash
pg_dump "postgresql://thf_owner:PASSWORD@HOST:5432/techfamilyhub" -Fc --compress=9 -f backups/techfamilyhub_$(date +%F).dump
pg_restore --no-owner --role=thf_owner -d "postgresql://thf_owner:PASSWORD@HOST:5432/techfamilyhub" \
  --clean --if-exists --exit-on-error backups/<file>.dump
```

On a managed PostgreSQL (Neon, Supabase, RDS, DigitalOcean), also turn on the provider's automatic backups and
point-in-time recovery. Keep the nightly `pg_dump` as an extra copy you control.

## 5. Before launch

Remove the sample data created by `seed_admin --demo` (its posts and saves are deleted by cascade):

```bash
docker compose exec -T db psql -U postgres -d techfamilyhub -c "DELETE FROM users WHERE email LIKE '%@example.com';"
```
