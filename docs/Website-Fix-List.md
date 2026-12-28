# Tech Family Hub: Fix List (testing notes)

Notes from Saqib's testing. **Do not change anything yet**; everything here will be fixed together later.
Started: 7 Dec 2026, local testing (Windows, PostgreSQL 16, no Docker).

## Progress

**Phase 1 done (8 Dec 2026)** — built, tested (41 backend tests, 36 browser checks) and delivered as a zip:
#1 Enter login, #3 Connect with us (YouTube still missing), #4 company dashboard text (new text, Saqib to confirm), #6 login notice on For Companies,
#8 Reply + Handled on messages, #19 Report button + admin Reports page + auto-hide after 3 reports, #21 suspend members + announcement bar
(graphs still to do), #22 company edit / close / re-post + rejection reason, #25 FAQ page (Success Stories and Find Talent still to do),
#26 one header button + role-first sign-up, #27 "Sign up" text, #28 Settings (change password, delete account), #29 reset password page
(email sending comes with #10), #30 Terms page, #31 job page with sharing, #53 minimum age 16, #62 Google for Jobs data, #63 scam-word flag,
#64 job auto-expiry, #92 community guidelines page, #113 sitemap.xml + robots.txt, #130 scam awareness page.
Also: all four founders' photos on the Team page (Kamran's and a new Sudais photo added 9 Dec), `tzdata` added to backend requirements, `simple-icons` removed.

**Phase 2 done (9 Dec 2026)** — built, tested (46 backend tests, 9 browser checks) and delivered as a zip:
#9 Super Admin + a separate login for each founder, with per-area permissions (opportunities, companies, members, CSV export, reports,
messages, announcement bar), #15 company analytics (apply clicks and saves per post), #21 admin graphs (new members per day, top cities,
top fields, opportunities by type), #108 activity log (who did what and when), #112 bulk approve / reject.
#127 dark mode: the site is already dark-only, nothing to add.
Also: hosting files for a VPS (Docker, Caddy with automatic HTTPS, `docs/DEPLOYMENT.md`).

**Phase 3 done (9 Dec 2026)** — every remaining item, built and tested (67 backend tests; type-check, lint and production build pass)
and delivered as one zip. Details per item in `PHASE-3-UPDATE.md`.
- Profiles: #11 #18 #23 #24 #25 #35 #51 #54 #55 #56 #58 #59 #60 #61 #99.
- Companies and jobs: #2 #32 #37 #40 #43 #57 #65 #66 #67 #68 #69 #70 #71 #72 #73 #74 #101 #102 #103 #104 #105 #123 #124 #125 #131 #132.
- Messages and notifications: #34 #42. Skill tests: #43.
- Community: #13 #17 #33 #36 #38 #44 #45 #81 #87 #88 #89 #91 #93.
- Events: #12 #76 #78 #83 #84 #85 #86 #90. Learning and content: #14 #39 #75 #77 #79 #80 #82 #106 #111.
- Freelance: #95 #96 #97 #98 #99 #100. Security: #41 #48 #49. Admin: #107 #110.
- Site-wide: #3 (YouTube link now set by admins in Content → Site texts), #5 footer logos, #20 Urdu (switch, RTL, font; menu, footer,
  home and login/sign-up translated so far), #46 install as app, #128 low-data mode, #129 accessibility settings,
  #114 #115 #116 #117 #118 #119 #120 #121 #122 technical work (optional Sentry / Umami / Redis keys, CI, backups, staging, CDN notes, security checklist in `OPERATIONS.md`).
- Keys still needed from Saqib (features stay hidden until then): Google and LinkedIn sign-in, Facebook page token, YouTube link.

**Skipped on Saqib's instruction (9 Dec 2026):** everything that needs an email service — #7 email change, #10 email notifications,
#16 job alerts by email, #29 reset-password email, #47 email verification, #50 login alerts, #52 notification settings,
#94 weekly newsletter, #109 email templates, #126 contact auto-reply. To be added once the Brevo account exists.

## Bugs

1. **Pressing Enter does not log in**
   After typing email and password, pressing Enter on the keyboard does not log in; the "Log in" button has to be clicked or tapped. Enter should log in too.
   *To check:* the login form is a real `<form>` and Enter should submit it. Test with browser autofill and with pressing Enter twice to find the cause. Check the other forms too (Join, Contact, Post opportunity, Forgot password).

## Improvements

2. **Company dashboard has too few features**
   Right now it only has Overview, Edit profile, Post an opportunity and the status of posts. Companies need more (see #15 Company analytics, #22 and #40 Company profile form).

3. **"Connect with us" section on the dashboards**
   Both the company and member dashboards should show all links, each with its icon:
   WhatsApp Community, WhatsApp Channel, Facebook Page, Facebook Group, LinkedIn, X, GitHub, Instagram, YouTube.
   The current "Join the community" card only has WhatsApp Community and Facebook Group; the rest are needed too.
   *Needed:* the YouTube channel link (not received yet).

4. **Company dashboard text needs rewriting**
   Change "Your company profile and posted opportunities" and the heading content; new text still to be decided.

5. **Logos next to the footer social links**
   The footer currently has text-only buttons. Add each platform's logo next to its link, and show the logo in its brand colour on hover.
   *Process:* show a screenshot first, then apply it.

6. **For Companies page: mention login up front**
   The whole form can be filled in without logging in, and the login prompt only appears after pressing Submit. This works as intended (login is required to stop fake jobs), but it would be better to say above the form "Log in with a company account to post", so people don't fill the whole form and get stuck.

7. **Company email cannot be changed in the profile**
   Profile edit lets you change name, city and links, but not the email, because it is the login identity. If needed, add a way to change email (with verification).

8. **Reply to contact messages from the admin panel**
   Admins can only read messages right now; there is no reply button. Each message in the admin panel needs a "Reply" button that sends the answer to the sender's email (from team@techfamilyhub.com).
   *To think about:* sending email straight from the website needs an email service (e.g. SMTP or Resend), the same work as #10. Easy first step: the Reply button opens the email app with the subject and address already filled in. Also a button to mark a message "Handled" (the `handled` column already exists in the database).

9. **Super Admin and separate admin accounts for all four founders**
   There is only one admin account right now (created by the seed script from `.env`), and no way to create another. Decided: **one admin panel, but each founder has their own login and their own permissions.**
   - **Super Admin** (Founder & CEO, Saqib): the top account. Can create and remove other admins, reset their passwords, decide who is allowed to do what, and see everything.
   - **Admin** accounts, one login per founder: CTO (Kamran Khan), COO (Sudais Khan), CCO (Sameer Khan). Example: the COO handles members and messages, the CCO approves opportunities.
   - A page visible only to the Super Admin, e.g. "Team / Admins", listing admins with a form to add a new one.
   - Every action shows who did it, e.g. "Approved by Kamran" (`approved_by` already exists).
   *Suggestion:* only the Super Admin can export the members CSV and create admins. Needs a `super_admin` role or a permissions field in the database, with a new Alembic migration.

## New features (to add later)

Saqib liked all of these. Claude's view: do #19 (Report button), #10 (email notifications) and #12 (events page) first.

10. **Email notifications**
    Automatic emails, e.g. when a company's job is approved or rejected, when an admin replies, a welcome email for new members, and password reset (the reset link is currently only printed in the backend console).
    *Needs:* an email service (SMTP or Resend) sending from team@techfamilyhub.com.

11. **Members directory**
    Members can find each other by field and city.
    *Privacy requirement:* only show what the member chooses to make "public". Everything is private by default, and the WhatsApp number and email are never public. The profile needs a "Show me in the directory" on/off switch.

12. **Events page**
    A list of online sessions, hackathons and workshops, with registration. Admins create events, members register, and admins can see the list of registrations.

13. **Showcase**
    Members can show their projects and portfolio (title, link, screenshot, tech stack), and other members can give feedback. With admin moderation to keep out spam. Also ties in with the "Showcase Friday" community rule.

14. **Blog / Resources**
    Posts like tech tips, roadmaps and "AI tool of the week". Written by admins or the CCO, public for everyone (also good for SEO).

15. **Company analytics**
    Show companies on their dashboard how many people clicked Apply and how many saved each job. The `application_clicks` and `saved_opportunities` data is already being collected; it just needs counts shown to the company.

16. **Job alerts**
    A member picks their field (and optionally city or remote), and gets notified as soon as a new job in that field is approved. On/off switch for alerts in the profile. A daily or weekly summary email is another option.
    *Cost notes (discussed 7 Dec):*
    - **Email:** cheapest. The hosting email (team@techfamilyhub.com) is free, but hosts set daily or hourly limits. Services like Brevo or Resend give a few hundred emails a day or a few thousand a month free on their free plans; more than that costs money. Check the exact plan limits on their websites before starting.
    - **WhatsApp (API):** every message costs money. So don't message each member separately; post new jobs once on the WhatsApp Channel for everyone, which is free.
    - **SMS:** always paid, no free plan. In Pakistan you buy a package from an SMS gateway company. Sending under the "TechFamily" name (masking) needs separate approval with documents. Use SMS only for essentials (e.g. login OTP), and only once membership grows.
    *Decided:* alerts go by email first, plus a post on the WhatsApp Channel.

17. **Mentorship**
    Senior members join as mentors (with field, experience and free time), and students can request a session time. The mentor accepts or rejects the request. Admins approve mentors so only trusted people become mentors.

18. **Verified member badge**
    Members whose LinkedIn or GitHub an admin has checked get a "Verified" mark on their profile, so companies can trust them. The admin panel needs a "verify member" button.
    *Note:* it must look different from the orange "Verified" badge on opportunities, so the two aren't confused.

19. **Report button (most important)**
    Every job has a "Report" button, so fake, scam or money-asking jobs reach the admins immediately. The reporter picks a reason (fake job, asked for money, wrong information, other). The admin panel has a "Reports" page where an admin can remove the job or block the company. If a job gets many reports, it is hidden automatically until an admin checks it.
    *Why it matters:* the community's whole identity is "verified jobs, no scams".

20. **Urdu language**
    The website can be read in Urdu too, with an English/اردو switch at the top. Urdu runs right-to-left (RTL) and needs an Urdu font (e.g. Noto Nastaliq Urdu). All text must live in one place (translation files) so both languages are easy to update.

## Improvements per area (7 Dec, second discussion)

Saqib liked all five areas.

21. **More in the admin panel**
    - Dashboard graphs: how many people join each day, and which cities and fields are most common.
    - A button to suspend or block members (also ties in with #19 Report).
    - A site-wide announcement bar at the top that admins write, edit and close themselves (e.g. "Online session tomorrow").

22. **Company dashboard: managing their own jobs**
    - Companies can edit, close or re-post their jobs. When an approved job is edited, it goes back to Pending for the admin and only becomes public again after admin approval, so nobody can slip in a scam later (Saqib specifically asked for this).
    - If a job is rejected, the company sees the reason and can fix and resubmit it (the rejection reason is already saved in the database).

23. **Member dashboard**
    - A bar showing what percentage of the profile is complete, with hints on what is left to fill.
    - Suggested jobs based on the member's field ("Jobs for you").

24. **Freelancer profile page**
    Each freelancer gets their own page showing what they do (services), what they charge (rate), and their past work (portfolio), so clients can find and hire them. Same privacy rule as #11 Members directory: the page is public only if the freelancer turns it on, and the WhatsApp number or email is never shown directly.

25. **New pages**
    - **FAQ:** common questions (how to join, how to post a job, what verified means, is it free).
    - **Success Stories:** success stories from the community (got a job, got a first freelance client). Added by admins, with that person's permission.
    - **Find Talent:** a public page where companies and clients can find good people by field and city (built on #11 and #24; only public profiles shown).

## New login and sign-up flow

26. **One button in the header, and choose a role first in sign-up**
    - **Header:** there are two buttons now, "Log in" and "Join Now". Remove "Join Now" and keep a single button, "Login / Sign up", styled like the orange Join Now button.
    - **First sign-up step is choosing a role:** clicking "Login / Sign up" first shows big cards: Student, Professional, Freelancer, Company / Software House, Client / Business. The form opens after a card is chosen.
    - **Form depends on the role:** remove the "Who are you" part from the form (already chosen). Keep name, email, password, confirm password, WhatsApp number and city, and change the other fields by role. E.g. a Student sees university, a Company sees company name; a company never sees a "university" field. This makes the form shorter and easier.
    - **Don't ask for the role at login:** login is only email and password. The role was saved at sign-up, so after login the website sends the user to the right dashboard automatically. Asking for a card at login too would make people pick the wrong card and get stuck.
    - Login and Sign up can be two tabs on one page ("Login" / "Sign up"), so one button reaches both.

27. **"Sign up" instead of "Join the community" on the login page**
    The bottom of the login page currently says "New here? Join the community" (`LoginForm.tsx`). Change it to "New here? Sign up".
    *Reason (Saqib):* "Join the community" can make a newcomer wonder whether it means a WhatsApp community, an X community, or what. "Sign up" is direct, and matches the new "Login / Sign up" header button.
    *Note:* this does not change the "Join the community" card on the dashboard (the WhatsApp Community and Facebook Group one); that is covered separately in #3.

## Pages needed before launch (7 Dec, found missing when checking the website)

28. **Settings page: change password and delete account**
    Logged-in members and companies currently cannot change their password or delete their account. Need a Settings page where you enter the old password to set a new one, plus a delete-account button (asks for the password again to confirm). Changing the password logs out other devices.

29. **Set-new-password page (reset password)**
    The "Forgot password" page exists, but the page for entering a new password after opening the reset link has not been built in the frontend yet. Build this page (it will be complete together with #10 email, since the link is currently only printed in the backend console).

30. **Terms & Conditions page**
    A Privacy page exists, but there is no page with the rules for using the website (ban on fake jobs, right to close accounts, limits of liability). The sign-up form's "I agree to the Terms and Privacy Policy" checkbox also depends on it. Needed before launch.

## More new features (7 Dec, third discussion)

Saqib liked all of these.

31. **A page and link for every job**
    All jobs currently show in one list. Each job should have its own page (e.g. `/opportunities/123`) with full details and Apply and Report buttons, whose link can be shared directly on WhatsApp, Facebook or LinkedIn. When shared, the link preview should show the job title and company name.
    *Apply stays as it is now (Saqib, 7 Dec):* the company gives its own apply link or a form link. (An idea of companies hiring only through our website without an external link was discussed and dropped.)

32. **Company public profile page**
    Each verified company gets its own page: logo, details, website, city, verified mark, and all its open jobs in one place. Clicking the company name on a job page leads here. (Details come from the #40 company form.)

33. **Q&A forum**
    Members ask coding or career questions, others answer, and the best answers rise to the top with upvotes. The person who asked can mark one answer as "correct". Admin moderation and a Report button here too.

34. **In-site notifications (bell)**
    A bell icon in the header that tells you your job was approved, an admin replied, someone answered your question, or a new event is up. Shows a count of unread notifications. Built on the same system as #10 email notifications.

35. **Full Career Profile module (like Digital Youth Hub), with a Resume generator inside**
    Saqib showed the profile on the PM's Digital Youth Hub. It is not just a resume builder, it is **the member's full career profile**, and the resume is generated from it automatically. The current member profile (name, field, city, links) should be replaced by this full profile. In Saqib's view this is the "best" feature.

    **Who this form is for (Saqib, 7 Dec):** Student, Professional, Freelancer and Client / Business, i.e. everyone except companies. **Companies do not get this form.** Companies get their own separate form and their own file/page (see #40).

    The profile has these sections, each in its own tab or card, each with "Add", "Edit" and "Delete" buttons:

    **35-1. Basic Information**
    - Full name, profile picture, and a short description (about me).
    - Phone number.
    - **Date of birth and gender: required fields** (Saqib said these are required).
    - Country, province/state, district, city, address.
    - *Privacy:* phone, date of birth, gender and address are never shown on public profiles (directory, Find Talent); only the member and admins see them. The member chooses which of these appear on the CV.

    **35-2. Education (as many as needed)**
    Each member can add multiple education entries:
    - **Level:** Matric / O Level / Other (equivalent), Intermediate / FSc / FA / ICS / A Level, Diploma (DAE etc.), Bachelors, Masters, MPhil, PhD.
    - **Education type:** Higher Education, or Technical & Vocational Education and Training.
    - **Degree or subject name** (e.g. BS Software Engineering, FSc Pre-Engineering).
    - **Institute name.**
    - **Location:** country (where they studied), province/state, district, city.
    - **Dates:** start date and end date.
    - **Status:** Completed, Present / In progress, Dropped out. If Present is chosen, no end date is needed.
    - Marks or CGPA (optional).
    - **Document upload:** degree or completion certificate file (e.g. Matric and Intermediate certificates).

    **35-3. Certificates & Diplomas (courses)**
    Same features as Education:
    - Course or diploma name, and the organization it was taken from.
    - Certificate number and issue date.
    - Start date, and how many months the course lasted.
    - Status: completed or ongoing.
    - Location (online, or city/country).
    - **Certificate file** upload.

    **35-4. Employment & Work Experience**
    - Current status: currently employed, not employed (looking for a job), student, freelancer.
    - Each job entry: organization/company name, job title, job type (full-time, part-time, internship, freelance, contract), location (city/country or remote), start and end dates, an "I currently work here" checkbox, and a short description of the work.

    **35-5. Skills & Languages**
    - **Digital skills:** pick from a list or type your own, e.g. HTML, CSS, JavaScript, Python, Flexbox, Grid, Tailwind CSS, prompt engineering, data engineering, Canva designing, web analyst, project management. Skill level (beginner, intermediate, expert) optional.
    - **Languages:** which languages they speak (Urdu, Pashto, English etc.), and how well (basic, fluent, native).

    **35-6. Additional Activities & Honors**
    Awards, competitions, hackathons, volunteer work, societies and other activities, with date and a short description.

    **35-7. Portfolio**
    Portfolio website link, GitHub, Behance etc. Projects from #13 Showcase can also be added here automatically.

    **35-8. Resume Generator (CV built automatically from all these sections)**
    - **Preview your resume** and **Download** buttons: the resume is built from the filled-in details, so there's no need to make a CV separately.
    - **Advanced options ("Build your resume"):**
      - Choose colours.
      - Choose font style.
      - Write or edit the summary.
      - Choose which sections go in the resume (education, courses, experience, skills, languages, honors, portfolio).
      - Template style: Modern, Classic, Creative.
      - Output format: HTML (web-friendly), PDF, Word (DOCX).
      - Save the template, preview and adjust, then Generate, which downloads straight to the laptop/phone.
    - **Resume upload:** anyone who already has their own CV can upload it (to show companies or to apply).

    **Decided (Saqib, 7 Dec):**
    - **Do not** collect CNIC, passport number or digital ID. Reason: companies don't need them, the website can't verify them with NADRA, and if data ever leaked these would be the most dangerous details. Identity is established with verified email, LinkedIn/GitHub (#18) and later phone OTP.
    - Date of birth and gender are **required** fields, but stay private (not shown on public profiles).
    - Education and certificate files will be uploaded.
    - This form is not for companies; they get their own form (#40).

    *Things needed to build it:*
    - **File storage:** for certificates, CVs and profile pictures (e.g. S3 or Cloudflare R2). A file size limit (e.g. 5 MB) and only PDF, JPG, PNG allowed (plus DOCX for CVs). Documents stay private; only the member and admins see them.
    - **Database:** separate tables for education, certificates, experience, skills, languages, honors, portfolio links and saved resume settings (many entries per member), with a new Alembic migration.
    - **Generating PDF/DOCX:** needs a backend library (WeasyPrint or browser print for PDF, python-docx for DOCX).
    - The dashboard's "profile completeness" bar (#23) is calculated from these sections.
    - This profile is also the foundation for #11 directory, #24 freelancer page, #25 Find Talent and #18 verified badge (only the sections the member chooses are public).

36. **Team-up board**
    People post "Looking for teammates for a hackathon or project", list the skills needed, and others can press "I want to join". The poster decides whom to take. (Opportunities already has a "collaboration" type; this is separate, for members among themselves.)

37. **New opportunity types**
    Opportunities currently have four types: job, internship, freelance, collaboration. Add scholarships, competitions, fellowships and open-source projects, plus filters for them on the Opportunities page.
    *Needs:* new values in the database's `opportunity_type` enum and a new Alembic migration.

38. **Points and leaderboard**
    Points for helping (answers in Q&A), showing projects (Showcase), attending events and becoming a mentor. A monthly leaderboard to keep people active. To stop points causing spam, points are only given for approved or upvoted contributions.

39. **Partners page**
    Logos and short details of universities, software houses and companies that partner with Tech Family Hub. The home page can also have an "Our partners" strip. Logos are only used with their permission.

40. **Company profile form (a separate form and its own file/page for companies)**
    The #35 career profile form is not for companies. Companies / Software Houses get their own separate form.
    **Decided (Saqib, 7 Dec): no field in this form is optional; every field is required** (the only exception is social links, see item 11 below). Until the form is complete, the company cannot post jobs, and the company only becomes "Verified" after an admin verifies it.
    1. **Basic details:** company name, logo, **About / Description** (a few lines about the company, e.g. "We are a software house in Swat that builds websites and mobile apps"), and the year it was founded. *Saqib:* the field label should be "About" or "Description".
    2. **Work:** which field it works in (e.g. web, AI, mobile, design), and which services it offers.
    3. **Team size:** how many people work there, e.g. 1–10, 11–50, 51–200, 200+.
    4. **Address:** country, province, city, and full address.
    5. **Work mode: choosing one of three options is required:**
       - **On-site:** work only at the office.
       - **Remote:** work only online, from home or anywhere.
       - **Hybrid (both):** both at the office and remote.
       *Saqib's point:* some companies work only remotely, some only on-site, and some both ways, so all three options are needed. The company's work mode shows on its public page (#32), and each job post can also have its own work mode (on-site, remote, hybrid), because different jobs at the same company can differ. (Jobs currently only have an "is_remote" yes/no; this needs to become these three options.)
    6. **Contact:** website, official email, office phone, and LinkedIn page.
    7. **Registration (required):** *Saqib's reason:* a company that isn't registered in Pakistan may be fake or fraudulent.
       - **Decided:** the company first chooses a "Registration type": **SECP** (private limited companies), **FBR NTN** (small software houses that are sole proprietorships or partnerships), or **PSEB**. At least one registration number is required. Foreign companies give their own country's registration number.
       - The registration document (e.g. certificate of incorporation, NTN certificate or PSEB certificate) is also uploaded.
       - When verifying a company in the admin panel, the number and document are shown, and the admin checks them on the SECP or FBR website before approving. Just typing a number isn't enough; the admin's check is the real verification.
    8. **Contact Person (the person who runs the company's account):** not just HR. *Saqib's point:* the account may be run by the CEO, founder, manager or another officer, so the field is called "Contact Person", not "HR".
       - The person's full name.
       - **Designation, typed by themselves:** no list or dropdown. The person types their own designation on the keyboard, e.g. "CEO", "Founder", "Manager", "HR". (Saqib decided this on 7 Dec.)
       - **Email (required), on the company's domain:** e.g. ali@companyname.com, not Gmail or Yahoo. This shows the person really belongs to that company. The form checks that the email domain matches the company website.
       - **Phone number (required).**
       - **WhatsApp number (required).**
       - **LinkedIn or another profile link (required):** the person's own LinkedIn or another professional profile link.
       - **Authorization letter (required upload):** a short letter on company letterhead, with the company stamp and the signature of a senior officer, stating that this person may run the company's account on Tech Family Hub. The surest way to stop fake people. The website offers a sample (template) of this letter to download, to make it easy for companies.
       - All Contact Person details stay private; only admins see them. They are not shown on the company's public page.
       *Decided (Saqib, 7 Dec):* name, designation, email, phone, WhatsApp, LinkedIn/profile link and authorization letter are all required for the Contact Person.
       - This person is treated as responsible for the jobs posted on behalf of the company, and the admin contacts them during verification.
    9. **Office photos:** upload 2–3 photos of the office outside and inside, to show the office is real. Admins review them during verification, and the company can choose to show them on its public page.
    10. **Google Maps location:** the office pin (a Google Maps link or dropping a pin on a map), so admins and people can see where the company actually is. A small map shows on the company's public page (#32).
    11. **Social links:** the company's Facebook, Instagram and GitHub (the LinkedIn page is already in item 6).
        *Decided (Saqib, 7 Dec):* the company adds only the social links it has. This is the only field in the whole company form that isn't required, because not every company has Instagram or GitHub. These fields can be left empty.
    12. **Hiring info:** which roles the company usually hires for, and whether it offers internships (yes/no). Shown on the company's public page, so students know internships may be available there.
    **Admin verification process (ties in with the #9 and #21 admin panel):**
    - **Verification call:** before approving a company, an admin calls the Contact Person once by phone or video, and records in the admin panel that the call happened, who made it and the outcome.
    - A company verification checklist in the admin panel: registration number checked, documents reviewed, authorization letter reviewed, office photos and location reviewed, call done. The "Verified" button only works once everything is complete.
    *Not chosen by Saqib:* names of the company's past projects or clients (don't add this).
    *Connects to:* #2 and #22 Company dashboard, #32 Company public page, #31 job page (company name, logo, work mode), and verification on the admin panel's Companies page.
    *Database:* a separate company profile table (or extend the existing company fields), a new work mode enum (onsite, remote, hybrid), fields for registration type/number and document, work mode instead of `is_remote` on jobs, and a new Alembic migration. Uses the #35 file storage for the logo and documents.

## Site-wide new features (7 Dec, fourth discussion)

41. **Log in / sign up with Google and LinkedIn**
    "Continue with Google" and "Continue with LinkedIn" buttons on the Login / Sign up page, so an account is created or logged into with one click, without a long form.
    - **Cost:** both are free, however many people log in.
    - **How (OAuth):** register the website on Google Cloud Console and LinkedIn Developers to get a Client ID and Client Secret, set the redirect link (e.g. `techfamilyhub.com/auth/google/callback`), put both keys in the backend `.env`, and add a FastAPI callback that takes the name and email from Google/LinkedIn and creates the account or logs in. After login, the same httpOnly-cookie session is created as now.
    - **Requirements:** the website must be live (real domain). Before publishing, Google asks for privacy policy (already exists) and terms (#30) links and domain verification. On LinkedIn, the "Sign In with LinkedIn using OpenID Connect" product must be requested.
    - **Role:** first-time users coming via Google/LinkedIn still choose a role card first, as in #26 (Student, Professional, Freelancer, Company, Client). If they choose Company, the full #40 company form and verification are still required; a Google login alone does not make a company verified.
    - **Note:** if a password account already exists with the same email, link both to one account (no duplicate accounts).

42. **In-site messaging (Messages / Inbox)**
    Companies and members can talk on the website itself, so members don't have to give out their WhatsApp number.
    - **Cost:** free, no outside service; runs on our own backend and database.
    - **Database:** `conversations` and `messages` tables (who sent it, to whom, when, read or not), with a new Alembic migration.
    - **Backend:** FastAPI endpoints to send a message, list conversations and open a past conversation.
    - **Real time:** messages arrive instantly without refresh via WebSocket. At first, a simpler approach that checks every few seconds (polling) is fine too.
    - **Inbox page:** a "Messages" page on the dashboard with all conversations and an unread count. New messages also show in the #34 notification bell.
    - **Spam protection:** only a company can send the first message (not a member), Block and Report buttons in every conversation (ties in with #19), and a limit on how fast messages can be sent (rate limit). Admins can view reported conversations.

43. **Skill tests**
    Short quizzes on the website, e.g. a 15–20 question test on HTML, CSS, JavaScript, Python or React. Passing puts a "Verified" badge for that skill on the member's profile (e.g. "Python Verified"), so companies can trust that the person really has the skill.
    - **Who can create tests (Saqib, 7 Dec):** three kinds of people:
      1. **Admins** (a "Skill Tests" page in the admin panel).
      2. **Companies / Software houses** (in the company dashboard).
      3. **Professionals** (in the professional's dashboard), because they have more experience.
      Each of these dashboards has a "Create test" form: test name, skill (e.g. Python), level (beginner/intermediate/advanced), time limit, pass mark, and questions (each with 4 options and one correct answer, plus an optional short explanation of the answer). The website marks it and shows the result automatically.
    - **Number of questions (set by Claude; Saqib said to decide it):** **minimum 10, maximum 50 questions** per test. The creator can add anywhere from 10 to 50; the form won't submit with fewer than 10. Suggestion: a typical test has 15–30 questions. Time limit about 1 minute per question (e.g. 20 questions = 20 minutes), adjustable by the creator.
    - **Decided (Saqib, 7 Dec), both required:**
      1. A test created by a company or professional does not go live directly; an admin checks and approves it first (to stop wrong answers or copied questions).
      2. Among professionals, only verified (#18) professionals can create tests.
    - Every test shows who made it ("Created by Tech Family Hub" or the company/professional's name), and the badge shows this too.
    - **Test and interview with a job (decided, Saqib, 7 Dec):** when posting a job, the company has a "Hiring process" field, which is **optional** (not required to post a job). The company picks one of four:
      1. **None:** apply directly.
      2. **Test only:** applicants first take the company's test (its own, admin-approved, or one of the website's tests).
      3. **Interview only:** no test; the company shortlists and interviews.
      4. **Test and interview:** test first, then interviews for those who pass.
      - For interviews, the company says whether it is online or at the office, and sends invites to shortlisted people on the website itself (via #42 messaging and #34 notifications). Date/time is set there.
      - The company only sees results for its own job's test, and the applicant list shows each person's test score and status (applied, took test, shortlisted, interview, selected, rejected).
      - The job page (#31) clearly says whether the job has a test, an interview or both, so applicants know in advance.
      - *Note:* this is the company's own real interview, not the website's "mock interview / interview prep" section (which Saqib rejected).
      - *Database:* a hiring process field on jobs (enum: none, test, interview, test_and_interview), linking a test to a job, and an applications table (currently only apply clicks are counted, not applicant status).
    - A minimum pass mark (e.g. 70%), a time limit per test, and a waiting period before retaking after failing (e.g. 7 days).
    - Questions are shuffled each time, so people can't pass by memorising or copying answers.
    - The badge also shows in the Skills section of the #35 career profile and on the resume. It looks different from the #18 verified member badge.
    - *Database:* tables for tests, questions and attempts, with a new Alembic migration.

44. **Campus Ambassadors**
    One student representative of Tech Family Hub at each university, who tells people about the community there, brings in new members and runs small events or sessions.
    - **No separate login:** it is an ordinary student account; an admin makes it an "Ambassador" (a button in the admin panel).
    - **New "Ambassador" section on the dashboard:** their own invite link (#45), how many people joined through them, how many members their university has in total, tasks from admins (e.g. "share the event post this week") which they can mark "done", and an ambassador ranking.
    - A profile badge, e.g. "Campus Ambassador, University of Swat". Certificates for those who do good work.
    - An optional public "Campus Ambassadors" page showing each university's ambassador, with a "Become an Ambassador" application form that admins approve.

45. **Invite friends**
    Every member gets their own invite link (e.g. `techfamilyhub.com/join?ref=saqib`). Anyone who signs up through that link is counted for that member.
    - The dashboard shows how many friends joined.
    - Points for bringing in more people (ties in with the #38 leaderboard), and the same link is used by Ambassadors (#44).
    - Buttons to share the link on WhatsApp and Facebook.
    - To stop points from fake accounts, a point is only given once the new member verifies their email or completes their profile.

46. **Mobile app (PWA)**
    Not a separate app at first, but a PWA (Progressive Web App): add a manifest file and a service worker to the Next.js website, after which phones show "Add to Home Screen / Install". Once installed, the website opens like an app, with its own logo and no browser bar.
    - **Cost:** free, no Play Store needed, and website changes appear in the app automatically. Push notifications can be sent too (ties in with #34).
    - **Later (if needed):** a real app on the Play Store and App Store with React Native, using the same FastAPI backend. A Google Play account is a one-time $25 and Apple Developer is $99 a year (check current prices again before starting).

**Other ideas (7 Dec, not decided yet):** CV tips, and a salary guide (members add their salary anonymously and the website only shows averages; later, once there are more members). Saqib hasn't asked to add these to the list yet.
**Not wanted (Saqib):** the interview prep / mock interview section.

## Ideas chosen from the Feature Ideas Backlog (7 Dec, fifth discussion)

Saqib went through `Feature-Ideas-Backlog.md` and chose all ideas except backlog #8 (phone OTP), #36 (weekly coding challenge), #57 (secure payments / escrow), #80 (Telegram auto-post), #85 (Pashto) and #92–96 (the money section: paid featured jobs, company plans, sponsors, paid workshops, donations). The chosen ideas are below as items 47–132; "(B#)" is the idea's number in the backlog.

### Accounts, security and privacy

47. **Email verification at sign-up (B1)**: new users confirm their email with a link before full access (the `email_verified_at` column exists, but there is no flow yet). Stops fake accounts. Before launch.
48. **Two-factor authentication, 2FA (B2)**: a 6-digit code from an authenticator app at login, required for admins and companies, optional for members.
49. **Active sessions (B3)**: see which devices are logged in (device, city, time) and "log out of all devices".
50. **Login alerts (B4)**: email when someone logs in from a new device.
51. **Download my data (B5)**: a member can download everything the site stores about them in one file.
52. **Notification settings page (B6)**: members choose which emails and alerts they get.
53. **Minimum age policy (B7)**: a minimum age (e.g. 16) in the Terms (#30) and on the sign-up form.

### Member profiles and networking

54. **"Open to work" / "Hiring" / "Available for freelance" status (B9)** on profiles, which companies can filter by.
55. **Public profile link (B10)**: e.g. `techfamilyhub.com/u/saqib`, with a QR code for CVs and visiting cards.
56. **Profile views count (B11)**: how many people viewed your profile this week (no names, for privacy).
57. **Follow members and companies (B12)**: get updates when they post.
58. **Skill endorsements (B13)**: other members press "Endorse" on a skill (like LinkedIn), e.g. "React, endorsed by 12 people". Lighter proof than skill test badges (#43), since friends can endorse each other.
59. **Recommendations (B14)**: short written recommendations from teachers, colleagues or clients; shown on the profile only after the member approves them.
60. **Member spotlight / Member of the month (B15)**: a featured member on the home page.
61. **Alumni network by university (B16)**: a page per university showing current students and graduates (alumni), so students can find seniors for advice or referrals. Only members with public profiles are shown.

### Jobs and opportunities

62. **Google for Jobs (B17)**: JobPosting structured data on job pages (#31) so jobs appear in Google job search. Free.
63. **Scam keyword auto-flag (B18)**: jobs with words like "registration fee", "pay to apply" or "security deposit" are automatically held for admin review. Before launch.
64. **Job deadlines and auto-expiry (B19)**: jobs close automatically after their last date (the `expired` status is already reserved). Before launch.
65. **Member application tracker, "My applications" (B20)**: applied, test taken, interview, offer, rejected, in one place (uses the applications table from #43).
66. **Salary range on job posts (B21)**: the company enters the salary range for that job (e.g. 50–70k). Works from day one, and later feeds the salary guide.
    *Decided (Saqib, 7 Dec):* **optional**, with a "Negotiable" option. Many companies don't want to show salary; making it required would stop them posting or push them to enter fake numbers. The form gently encourages it (e.g. a note "Jobs with a salary range get more applicants"), and jobs with a range show it clearly on the job card and job page.
67. **Similar jobs (B22)** on each job page.
68. **Saved searches (B23)**: save a filter (e.g. "React, Peshawar, remote"), reopen it in one click, and get an alert when a matching new job is approved.
69. **Featured / pinned jobs (B24)**: admins pin important jobs to the top.
70. **Jobs map (B25)**: jobs by city on a map.
71. **Remote jobs from abroad (B26)**: a separate section.
72. **Job post templates (B27)** for companies, so posts are complete and consistent.
73. **Duplicate job detection (B28)**: warn when the same job is posted twice.
74. **Follow a company (B29)**: alert when it posts a new job (part of #57).

### Learning and growth

75. **Learning roadmaps (B30)**: step-by-step paths (Frontend, Backend, AI, Design) with progress tracking per member.
76. **Event certificates with verification (B31)**: auto-generated certificates for attending events, with a code/QR anyone can check on a "Verify certificate" page.
77. **Resources library (B32)**: curated free courses, links, PDFs and tools by field.
78. **Session recordings library (B33)**: past sessions and workshops (YouTube embeds) in one place.
79. **Project ideas bank (B34)**: project ideas for students by level.
80. **Open-source board (B35)**: "good first issue" tasks from open-source projects on GitHub, by field, so students can contribute to real projects and get credited.
81. **Study groups (B37)**: members form groups by topic (e.g. "Learning React"). Inside the website: each group has its own page to join, post, ask questions and share notes (can use #42 messaging). Live classes happen on Google Meet outside the site, with the link on the group page. First version can be just the group page and Meet link; chat added later.
82. **Tech news digest (B38)**: a short weekly summary of tech news for Pakistan.

### Community and events

83. **Hackathon management (B39)**: register teams, submit projects, judges score them, results published.
84. **Event check-in with QR (B40)**: scan at the door to mark attendance (feeds certificates #76 and points #38).
85. **"Add to Google Calendar" (B41)** button on events.
86. **Event photo gallery (B42)**: photos from past events.
87. **City chapters (B43)**: a branch of the community per city (Swat, Peshawar, Islamabad, Lahore etc.), each with a local lead who brings local members together and arranges meetups.
88. **Discussion forums by field (B44)**: open discussion areas per field (AI, Web Development, Cybersecurity, Design) for opinions, experiences and news. Q&A (#33) solves problems; forums are for conversation.
89. **Polls (B45)**: admins ask quick questions (e.g. "Which workshop next?").
90. **Volunteer sign-up (B46)** for events.
91. **Women in Tech circle (B47)**: a space with its own sessions, female mentors, and jobs/scholarships for women.
    - **Website:** a public page anyone can see (what the circle is, upcoming sessions, a join button), and a private part (posts, discussion, member list) visible only to approved members. A female admin checks and approves each join request; the gender field alone is not trusted, because anyone could fill it wrongly.
    - **WhatsApp:** a separate "Women in Tech" group inside the WhatsApp Community, women only. Members can see each other's numbers in a WhatsApp group, so its admin should be a trusted woman who checks new members carefully.
92. **Community guidelines / Code of conduct page (B48).**
93. **Feedback / suggestion box (B49)**: members send ideas to the team.
94. **Weekly newsletter (B50)**: new jobs, events and tips in one weekly email.

### Freelancers and clients

95. **Client project board (B51)**: clients post small projects, freelancers send proposals.
96. **Proposals (B52)**: a freelancer sends price, time and a message for a client project.
97. **Service packages / gigs (B53)**: fixed-price services, e.g. "Landing page for Rs X".
98. **Ratings and reviews (B54)** after a project is done, from both sides.
99. **Freelancer availability calendar (B55).**
100. **Invoice generator (B56)**: freelancers make a simple PDF invoice for their clients.

### Companies

101. **Multiple recruiters per company (B58)**: one company account with several team members, each with their own login.
102. **Shortlist / save candidates (B59)** from Find Talent (#25).
103. **Candidate notes (B60)**: private notes on applicants, visible only to that company.
104. **Campus hiring drives (B61)**: companies run hiring days at universities through the site.
105. **Company culture section (B62)**: team photos, benefits and office life on the company page (#32).

### Admin and operations

106. **Content management, CMS (B63)**: admins edit home page text, FAQ, team, partners and announcements without code.
107. **Unified moderation queue (B64)**: one page with everything waiting for review (jobs, tests, reports, mentors, showcase), e.g. "3 new jobs, 2 tests, 1 report", approve or reject from there.
108. **Audit log page (B65)**: full record of who did what and when, e.g. "Kamran approved a job, 10 am" (extends #9).
109. **Email templates editor (B66)**: admins edit the text of automatic emails (welcome, job approved etc.) without code.
110. **Monthly report (B67)**: members, jobs, events and growth as a PDF or page.
111. **Maintenance mode (B68)**: a "back soon" page during updates.
112. **Bulk actions (B69)**: tick many items (e.g. 20 jobs) and approve or reject them in one click.

### Technical work (Saqib: these are technical tasks rather than features, but keep them all)

113. **SEO basics (B70)**: `sitemap.xml`, `robots.txt`, Open Graph share images, page titles and descriptions. Before launch.
114. **Error and uptime monitoring (B71)**: alerts when the site breaks or goes down (e.g. Sentry, UptimeRobot free plans). Before launch.
115. **Automatic daily backups (B72)** to cloud storage, with a monthly restore test (extends `docs/BACKUP_RESTORE.md`). Before launch.
116. **Privacy-friendly analytics (B73)**: visitor numbers without tracking people (e.g. Umami or Plausible).
117. **Rate limiting in Redis (B74)**: the current in-memory limiter only works on one server; Redis keeps the count shared across servers.
118. **Background job queue (B75)**: emails and heavy tasks run in the background so users get an instant response (e.g. ARQ or Celery).
119. **CI with GitHub Actions (B76)**: tests run automatically on every push; broken code is caught before it reaches the site.
120. **Staging environment (B77)**: a private copy of the site (e.g. `staging.techfamilyhub.com`) where changes are tried before going live.
121. **Image optimisation / CDN (B78)**: images made lighter (e.g. WebP) without losing quality, and served from a CDN (e.g. Cloudflare) so they load fast.
122. **Security review before launch (B79)**: headers, file uploads, permissions and dependency checks.

### Reach and sharing

123. **"Share to WhatsApp Channel" button (B81)**: when a job is approved, a ready-made post is copied so the admin can paste it into the WhatsApp Channel (avoids WhatsApp API costs).
124. **Facebook page auto-post (B82)** of approved jobs and events.
125. **RSS feed for jobs (B83)**: a link other websites or apps can use to show new jobs automatically.
126. **Contact form auto-reply (B84)**: "We got your message, we'll reply soon" email.

### Language and access

127. **Dark mode (B86).**
128. **Low-data / slow internet mode (B87)**: lighter pages for weak connections.
129. **Accessibility settings (B88)**: bigger text, high contrast.

### Trust and safety

130. **Scam awareness page (B89)**: "Never pay to apply", how to spot fake jobs, how to report. Before launch.
131. **Internal watch list of removed scammers (B90)**: names, emails and numbers of companies or people removed for fake jobs, private to admins, so they are caught if they return with a new account. Never public (naming someone a scammer publicly carries legal risk).
132. **Company reviews / internship experiences (B91)**: members share their experience of a company, shown only after admin review.

## Worked fine in testing (no change needed)

- Job posted by a company → Pending in admin → Approve → appeared on the public Opportunities page.
- Message from the contact form → arrived in admin Messages.
- Clicking Apply on sample opportunities opens nothing because their links are fake (example.com). Real posts will work fine.

## Before launch (reminders)

- #28, #29 and #30 (Settings, reset password page, Terms page) must be built before launch.
- Also before launch (Claude's suggestion): #47 email verification, #48 2FA for admins and companies, #63 scam keyword auto-flag, #64 job auto-expiry, #113 SEO basics, #114 monitoring, #115 automatic backups, #122 security review, #130 scam awareness page.
- Remove sample data ("[Sample]" opportunities and @example.com accounts).
- ~~Add photos of the other three founders~~ Done (9 Dec): all four founders have photos.
- Put real passwords in `.env`, and change the admin password.
- The `simple-icons` package was installed in the workspace for the footer logos. Remove it if the logos aren't used.
- Add `tzdata` to the backend `requirements.txt` (turned out to be needed on Windows for the Asia/Karachi time zone).
