# Phase 1 update: how to install it on your computer

This update adds a new database migration and one npm package. Do these steps once after replacing your project folder.

## 1. Backend (database)

```
cd backend
.venv\Scripts\activate          (Windows)   or   source .venv/bin/activate   (Mac/Linux)
pip install -r requirements.txt
python -m alembic upgrade head
```

`alembic upgrade head` adds the new tables and columns (reports, announcement bar, job flags, suspended accounts,
closed jobs). Your existing data stays as it is.

## 2. Frontend

```
cd frontend
npm install
npm run dev
```

## 3. What is new

| Where | What |
| --- | --- |
| Header | One orange **Login / Sign up** button. Login and Sign up pages have tabs. |
| Sign up (`/join`) | Step 1: choose Student, Professional, Freelancer, Company or Client. Step 2: a form that fits the choice. |
| Every job | Its own page (`/opportunities/<id>`) with Apply, Save, Share (WhatsApp, Facebook, LinkedIn, copy link) and **Report**. |
| Company dashboard | Edit, Close and Re-post your jobs. Editing sends the job back for admin review. |
| Settings (`/dashboard/settings`) | Change password (logs out other devices), delete account. |
| New pages | `/faq`, `/terms`, `/stay-safe`, `/guidelines`, `/reset-password`, `/sitemap.xml`, `/robots.txt` |
| Admin | **Reports** page, **Announcement bar** page, Suspend / Reactivate members, Reply + Mark handled on messages, scam-word and report warnings on pending jobs, new overview numbers. |
| Automatic | Jobs past their deadline become "Expired" (checked every hour and on every admin visit). Jobs with words like "registration fee" are flagged for the admin. A job with 3 open reports is hidden until an admin checks it. |

## 4. Not done yet (needs outside services or later phases)

- Reset links are still printed in the backend console, not emailed (email service, #10).
- YouTube link in "Connect with us" (waiting for the channel link).
- Admin graphs (#21), Success Stories and Find Talent pages (#25) and everything from #9 onward in the fix list that is not marked done.
