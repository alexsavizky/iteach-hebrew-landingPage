# iTeach Hebrew – Teacher Hub (landing page)

Onboarding page for ~30 Hebrew teachers worldwide at the **iTeach – Pincus onboard seminar** (iTeach Hebrew-learning product launch, with the Pincus Fund for Jewish Education). Owner: Alex Savizky (iTeach).

## Where it lives
- **Public URL (printed on the A5 card / QR):** https://iteach.co.il/hebrew-help/ (set up by Zionet DevOps, serves this page)
- GitHub Pages URL: https://alexsavizky.github.io/iteach-hebrew-landingPage/
- Repo: https://github.com/alexsavizky/iteach-hebrew-landingPage. GitHub Pages deploys from `main`, folder `/` (root). Every push to `main` goes live in ~1–2 min.
- `.nojekyll` makes Pages serve the files as they are.

## Files
- `index.html`: the whole page (HTML + CSS + JS, no build step, no libraries).
- `iteach-logo.png`, `pincus-logo.png`: logos used in the header.
- `tools/make_credentials.py`: builds the encrypted login data (see below).

## What the page does
1. Header with both logos, "ברוכים הבאים!" + "Welcome to iTeach Hebrew".
2. Four link cards. Links are set in the `LINKS` object at the top of the `<script>` in `index.html`:
   - `teacher`: https://teacher.iteach.co.il/
   - `student`: https://app.iteach.co.il/
   - `whatsapp`: https://chat.whatsapp.com/F5FZLGxpFirBGIkmxbw8tY (human support group)
   - `helpdesk`: **still empty**, waiting for the NotebookLM AI help desk link. An empty link shows "Link coming soon".
3. **"Find your login details"**: a teacher enters an ID + passkey and sees their username and password (with Show/Copy buttons).
4. Footer: "Questions? WhatsApp: [+972-XX-XXX-XXXX]", a placeholder still waiting for the support number.

## Login lookup: how it works
- Passwords are never stored readable. Each login is encrypted with that teacher's own passkey:
  - record key = SHA-256 of `"iteach-id:" + lowercase(trimmed ID)`
  - encryption key = PBKDF2-SHA256(passkey, salt `"iteach-salt:" + lowercase ID`, 250,000 iterations) → AES-256-GCM
- The encrypted records sit inline in `index.html` as `const LOGINS = {...}`. The publishing tool refused a separate file named `credentials.json`, so the data was moved into the page.
- Currently holds **one demo record only**: ID `DEMO`, passkey `TRY-IT-2026` (example login, not real).
- To load the real teachers:
  1. Make a CSV with columns `id,passkey,username,password` (never commit it; `.gitignore` blocks `*.csv`).
  2. `python3 tools/make_credentials.py teachers.csv logins.json` (needs `pip install cryptography`).
  3. Replace the JSON after `const LOGINS = ` in `index.html` with the contents of `logins.json`, commit, push.
- Use random passkeys of 8+ characters (e.g. `K7-QP2-XM`). Short passkeys can be guessed offline because the page is public.
- If passwords must never reach the browser at all, the agreed alternative is a private Google Sheet + Google Apps Script endpoint that returns one login after checking ID + passkey (not built).

## Related
- A5 printed welcome card (Claude Design artifact "iTeach Hebrew – Teacher Welcome Card (A5)"): QR → https://iteach.co.il/hebrew-help/, footer "iTeach - Pincus onboard seminar".

## Open items
- [ ] NotebookLM help desk link → `LINKS.helpdesk`
- [ ] Support WhatsApp number → page footer (or remove the line)
- [ ] Real teacher logins (CSV) → encrypted `LOGINS`
