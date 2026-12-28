# Phase 4 update: Fix List 2 (13 Dec 2026)

All 27 items of Fix List 2 are done: the 20 fixes found while testing Phase 3 and the 7 new features chosen on
10 Dec. Nothing from the first fix list was changed.

## How to update an existing installation

1. Back up the database first (see `BACKUP_RESTORE.md`).
2. Backend:
   ```bash
   cd backend
   pip install -r requirements.txt     # adds pypdf, used to read PDF CVs (#22)
   python -m alembic upgrade head      # migration 0013
   ```
   Migration `0013` adds roles and permissions, the job level, company follow-up notes, event map fields, interview
   experiences, internship certificates and the daily streak. Existing data is kept:
   - every non-super admin keeps exactly what they could do (each old tick box becomes all the actions in that area);
   - every existing recruiter gets a "Recruiter" role with everything a recruiter could do before.
   The migration can be undone with `python -m alembic downgrade 0012`.
3. Frontend:
   ```bash
   cd frontend
   npm install
   npm run build
   ```
4. In your `.env` (see `backend/.env.example`):
   - `REQUIRE_2FA_STAFF=false` (now the default): two-factor login is optional for everyone (#3).
   - `COMPANY_VERIFICATION_STRICT=false` (now the default): approving a company is your decision; an incomplete
     profile shows a warning, not a block (#18).
5. Restart the API and the website.
6. Admin → Content → Site texts: fill the new **Support us / Donate page** box (bank, JazzCash, Easypaisa or a link).
   Until it is filled, the Support page asks people to contact you on WhatsApp.

## What changed

| # | Item | Where to see it |
| --- | --- | --- |
| 1 | The dashboard sidebar has its own height and scrollbar; the page scrolls on its own | every dashboard |
| 2 | **Team, roles & permissions**: "Add team member", role names you type (Admin, Manager, Salesman, Moderator...), exact permissions per area (e.g. opportunities: see, approve, reject, edit, delete, pin, bulk, export), extra permissions for one person. Changing a role changes everyone with it | Admin → Team & roles |
| 3 | Two-factor login is optional: a small notice after login with **Turn on** and a cross; it asks again after 5 days, never once it is on | after login |
| 4 | Settings → **Email address**: change your login email (current password needed; other devices are logged out) | Settings |
| 5 | **Light mode**: sun / moon switch in the header (and theme choice in Display settings); remembered on the device; follows the phone or laptop the first time | whole site |
| 6 | The sidebar closes to icons and opens again (remembered on the device); on phones it slides in over the page | every dashboard |
| 7 | Top menu: Opportunities, Community, Learn, Events, For Companies, and **More ▾** for the rest; the phone menu shows everything | public site |
| 8 | Language switch, display settings (gear) and theme switch sit to the right of Login / Sign up | header |
| 9 | The announcement bar runs like a **news ticker** (up to 5 at once); pauses under the mouse and with a pause button; one line at a time with "Reduce motion" or low-data mode | top of every public page |
| 10-11 | Footer social links are icons only, each platform's own logo (real WhatsApp mark, new X mark) with its colour on hover | footer |
| 12 | Footer: **Email:**, **WhatsApp / Phone: 0300 0184193** (opens WhatsApp, and "Call"), **Address** | footer |
| 13 | Footer links in four groups; on phones each opens with an arrow | footer |
| 14 | **Partner with us** (opens Contact with the subject set) and **Support us** (new page, no payment gateway) | home, footer, /support |
| 15 | Every sign-up form asks for WhatsApp **and** a phone number (both required). Companies and clients no longer give "the level they usually hire"; each job has its own level (Intern, Beginner, Intermediate, Expert) shown on the job. Companies are not asked "I'm looking for" | sign-up, Post an opportunity |
| 16 | "Connect with us" card: real logos (new X, WhatsApp, Facebook) | dashboards |
| 17 | Companies get the same roles and permissions for their own team (post / edit jobs, messages, skill tests, talent list, applicants, company profile, delete, analytics, internship certificates). Only the owner manages the team | Company → Team & roles |
| 18 | Company dashboard: "First complete your company profile" with a **percentage bar** and what is missing; once everything is filled it goes for verification by itself ("sent for verification, 24-48 hours"). Admin → Companies lists **every** company with its percentage, contact person, WhatsApp and phone, what is missing, sign-up date, "Mark contacted today" and a note. Approving an incomplete company asks "This company has filled 30%. Approve anyway?". Admins are notified only when a profile is complete | company dashboard, Admin → Companies |
| 19 | Long rows of tabs became **open-and-close sections** (accordion): Career profile (old `?tab=education` links still open that section), company profile form, freelance dashboard and marketplace, community, learn, admin community, admin content, admin reports, admin opportunities | those pages |
| 20 | Student, Professional and Freelancer each have their **own dashboard and menu**; "Connect with us" sits at the top on phones and in the right-hand column on wide screens | member dashboard |
| 21 | **Job scam checker**: paste a job message or link; "looks risky / be careful / nothing suspicious", the reasons, what to do, and **Report it** | /scam-check |
| 22 | **CV review**: the site-built CV or an uploaded PDF / Word CV; suggestions on sections, numbers, summary, spelling, length, skills for your field and links; the profile-strength checklist is shown too | Dashboard → CV review |
| 23 | **Interview experiences**: members share company, role, rounds, questions, how long, result; a moderator checks each one; name can be hidden; shown on the company page too | /interviews, Admin → Community |
| 24 | **Internship certificates** issued by companies with a code and QR; checked on the same /certificates page as events; the intern sees them in Career profile and can save a PDF | Company → Internship certificates |
| 25 | **University leaderboard** (from 3 members; public activity only) | /universities |
| 26 | **Daily streak**: days in a row of real work (roadmap step, answer or post, test passed, application, interview story, CV review), badges at 3, 7, 30 and 100 days, bonus points every 7 days | member dashboard |
| 27 | **Map of tech events across Pakistan**: our own and outside events (admins add organizer and their page), filters by city, field and date, and "events near me" | /events/map; Admin → Events form has the new fields |

## Notes

- **Email change (#4).** Works now with the current password. When the email service (Brevo / cPanel) is set up, a
  confirmation link to the new address will be added before the switch, together with the other email features.
- **CV review (#22)** uses free rules, no AI service and no running cost. Scanned (picture) PDFs cannot be read.
- **Scam checker (#21)** is advice, not a guarantee (the page says so). Reports arrive in Admin → Contact messages with
  the subject "Scam report (job scam checker)".
- **Roles.** A role in use cannot be deleted: give its people another role first. The Super Admin and the company
  owner can always do everything. New permission areas: **Events** is its own area now (it was part of Content).
- **Still needed from Saqib:** YouTube channel link (Admin → Content → Site texts), Google and LinkedIn sign-in keys,
  Facebook page token, the Brevo (or cPanel email) account, and the donation details for the Support page.

## Checked

- Backend: 77 tests pass (10 new for Fix List 2), migration up / down / up tested with old data, models match the
  migrations (`alembic check`), lint passes.
- Frontend: type check, lint and production build pass.
