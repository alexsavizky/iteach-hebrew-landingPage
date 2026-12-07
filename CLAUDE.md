# iTeach Hebrew – Teacher Hub (landing page)

Onboarding page for ~30 Hebrew teachers worldwide at the **iTeach – Pincus onboard seminar** (iTeach Hebrew-learning product launch, with the Pincus Fund for Jewish Education). Owner: Alex Savizky (iTeach).

## Where it lives
- **Public URL:** https://hebrew-help.iteach.co.il/ (set up by Zionet DevOps, serves this page). The old https://iteach.co.il/hebrew-help/ returns 404.
- GitHub Pages URL: https://alexsavizky.github.io/iteach-hebrew-landingPage/
- Repo: https://github.com/alexsavizky/iteach-hebrew-landingPage. GitHub Pages deploys from `main`, folder `/` (root). Every push to `main` goes live in ~1–2 min.
- `.nojekyll` makes Pages serve the files as they are.

## Files
- `index.html`: the whole page (HTML + CSS + JS, no build step, no libraries).
- `iteach-logo.png`, `pincus-logo.png`: logos used in the header.
- `tools/apps-script/Code.gs` + `SETUP.md`: Google Apps Script bound to the private logins sheet (lookup endpoint + welcome emails).

## What the page does
1. Header with both logos, "ברוכים הבאים!" + "Welcome to iTeach Hebrew".
2. Five link cards. Links are set in the `LINKS` object at the top of the `<script>` in `index.html`:
   - `teacher`: https://teacher.iteach.co.il/
   - `student`: https://app.iteach.co.il/
   - `whatsapp`: https://chat.whatsapp.com/F5FZLGxpFirBGIkmxbw8tY (support group for the online training)
   - `whatsappIsrael`: https://chat.whatsapp.com/J0xFxofEEhhLmN54MCl9UE (group for the on-site Israel seminar)
   - `helpdesk`: https://notebook.google.com/notebook/f5286049-7962-40a2-b525-aea956b7cb8c/preview (NotebookLM AI help desk; needs a Google sign-in).
3. **"Find your login details"**: a teacher enters their email + last name and sees their teacher-portal username, student-app username and password (with Show/Copy buttons). Offline demo: `demo@iteach.co.il` / `demo`.
4. No footer (the WhatsApp-number placeholder was removed; support is the WhatsApp group card).

## Logins: how it works
- Source of truth: private Google Sheet **"iTeach Hebrew – Teacher Logins (PRIVATE)"** in Alex's work Drive (owner only). One row per teacher: School, Country, First name, Last name, Teacher email, Student portal username, Password, Notes, Email sent.
- Built from the organizer's list `JEDAI_Participants_Email_Contacts_25.11.26.xlsx` (19 teachers, 15 schools). Never commit that file or any export of the sheet.
- **Teacher portal username = the teacher's real email.** The system needs unique emails, so the **student portal username is a made-up address** `<firstname>.student@iteach.co.il`. Same password for both (`Word-1234` style, no 0/1).
- The system has **no "change password"** yet, so passwords are set by us and can't be changed by teachers.
- Lookup: the page POSTs `{email, last}` to the Apps Script web app (`LOOKUP_URL` in `index.html`). The script matches the email exactly and the last name loosely (case, accents, hyphens; any part of a two-part last name), and locks an email for 15 min after 8 wrong tries. Empty `LOOKUP_URL` → page says the lookup isn't switched on yet.
- Known risk, accepted for the seminar: someone who knows a colleague's email + last name can see their login. Before real student data goes in, the system needs a change-password feature.
- Welcome emails: sent from the sheet's **iTeach** menu, only to rows ticked in the "Send in next batch" column (groups start training on different days). Schedule is in Israel time. Text approved by the Pincus Fund (signature "The iTeach Team", iTeach logo inline). BCC list lives only in the sheet's copy of the script, not in this public repo. Setup: `tools/apps-script/SETUP.md`.
- The old encrypted-in-page approach (make_credentials.py, `LOGINS`) was removed; it's in git history.

## Related
- A5 printed welcome card (Claude Design artifact "iTeach Hebrew – Teacher Welcome Card (A5)"): QR → https://iteach.co.il/hebrew-help/ (OLD address, now 404: the card needs the new URL), footer "iTeach - Pincus onboard seminar".

## Open items
- [ ] Create the 19 teacher + 19 student accounts in the iTeach system from the sheet
- [ ] Fix the 3 rows flagged in the sheet's Notes column: 1 missing email, 2 names to confirm
- [x] Apps Script deployed as web app; URL is in `LOOKUP_URL` (redeploy as "New version" on the same deployment to keep the URL)
- [ ] Send test email, then schedule the welcome emails
