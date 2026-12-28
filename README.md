# Tech Family Hub

> **Updating an existing install?** After replacing the files, run `python -m alembic upgrade head` in `backend` and `npm install` in `frontend`. See [docs/PHASE-4-UPDATE.md](docs/PHASE-4-UPDATE.md) (latest: Fix List 2), [docs/PHASE-3-UPDATE.md](docs/PHASE-3-UPDATE.md), [docs/PHASE-2-UPDATE.md](docs/PHASE-2-UPDATE.md) and [docs/PHASE-1-UPDATE.md](docs/PHASE-1-UPDATE.md). To put the site online, see [docs/DEPLOYMENT.md](docs/DEPLOYMENT.md).

Pakistan's Tech Family: a community platform for students, developers, designers, AI/data people, IT professionals, freelancers, clients and software houses. Domain: techfamilyhub.com.

```
tech-family-hub/
├─ frontend/            Next.js 14 (App Router) · TypeScript · Tailwind · Framer Motion · React Hook Form + Zod
├─ backend/             FastAPI · Pydantic v2 · SQLAlchemy 2.0 (async, asyncpg) · Alembic · argon2 · JWT
├─ docker-compose.yml   PostgreSQL 16 (+ optional pgAdmin)
├─ docker/postgres/     first-start script: least-privilege roles and databases
└─ docs/                DATABASE_HANDOVER.md (schema and queries), BACKUP_RESTORE.md
```

The browser only talks to the frontend. Next.js proxies `/api/v1/*` to FastAPI, so auth cookies are first-party and httpOnly.

## Requirements

- Docker Desktop (for PostgreSQL 16)
- Python 3.11+
- Node.js 18.17+ (20 LTS recommended)

## 1. Database (PostgreSQL 16 on localhost:5432)

```bash
cp .env.example .env                   # set the passwords (project root)
docker compose up -d                   # first start creates roles thf_owner / thf_app and both databases
docker compose --profile tools up -d   # optional: pgAdmin on http://localhost:5050
```

## 2. Backend (http://localhost:8000)

```bash
cd backend
python -m venv .venv
source .venv/bin/activate              # Windows: .venv\Scripts\activate
pip install -r requirements-dev.txt
cp .env.example .env                   # same DB passwords as the root .env; set SECRET_KEY and ADMIN_PASSWORD
alembic upgrade head                   # create the schema
python -m scripts.seed_admin --demo    # admin + [Sample] accounts and opportunities
uvicorn app.main:app --reload --port 8000
```

Generate a secret key with `python -c "import secrets; print(secrets.token_urlsafe(48))"`.

- API docs (development only): http://localhost:8000/docs
- Tests: `pytest` (uses the throwaway `techfamilyhub_test` database and rebuilds its schema each run)
- New schema change: edit the model, then `alembic revision --autogenerate -m "what changed"`, review the file,
  and run `alembic upgrade head`
- Backups: `docs/BACKUP_RESTORE.md`

## 3. Frontend (http://localhost:3000)

```bash
cd frontend
npm install
cp .env.example .env.local
npm run dev
```

Other scripts: `npm run build`, `npm start`, `npm run lint`, `npm run typecheck`.

## Accounts after `seed_admin --demo`

| Role    | Email                    | Password                           |
| ------- | ------------------------ | ---------------------------------- |
| Admin   | value of `ADMIN_EMAIL`   | value of `ADMIN_PASSWORD` in .env  |
| Company | company@example.com      | Company123                         |
| Student | student@example.com      | Student123                         |

Sample data is marked: titles start with `[Sample]`, accounts use `@example.com`. Remove it before launch
(see `docs/BACKUP_RESTORE.md`, section 5), or run the seed without `--demo`.

## How auth works

- One `users` table, one login. Roles: student, professional, freelancer, company, client, admin.
- Company sign-ups start as `pending_verification`; an admin approves them before they can post.
- Login sets three cookies: `access_token` (JWT, 15 min, httpOnly), `refresh_token` (opaque, 7 days, httpOnly, path `/api/v1/auth`, rotated on every refresh, stored hashed), and `thf_session` (role only, readable, used for page routing; grants nothing).
- Logout revokes the refresh token. Re-using an old refresh token revokes all of that user's sessions.
- Pages are guarded by `frontend/src/middleware.ts`; data is guarded by FastAPI (`get_current_user`, `require_role`).
- Forgot password: the endpoint logs a signed reset link to the backend console (email sending comes later).

## Where things live

| What | Where |
| --- | --- |
| Design tokens | `frontend/tailwind.config.ts`, `frontend/src/app/globals.css` |
| Site text, links, fields, team | `frontend/src/lib/constants.ts` |
| Every API call | `frontend/src/lib/api.ts` |
| Frontend validation | `frontend/src/lib/validators.ts` |
| Backend config | `backend/app/core/config.py` (reads `backend/.env`) |
| Layers | `backend/app/routers → services → repositories → models`, with `schemas/` separate |

## Before launch

- Frontend `lib/constants.ts`: team `[NAME]` and photos, `[OFFICIAL NUMBER]`, `[DATE]`, and `SOCIAL_LINKS`.
- Backend `.env`: `ENVIRONMENT=production`, a real `SECRET_KEY`, `COOKIE_SECURE=true`, `CORS_ORIGINS` and `FRONTEND_URL` set to `https://techfamilyhub.com`.
- Database: strong passwords in both `.env` files, daily backups scheduled, sample data removed.
- Rate limits and the stats cache are in-memory per process; move them to Redis when running more than one API server.
