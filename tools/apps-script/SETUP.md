# Setting up the login sheet (about 10 minutes, once)

The private Google Sheet "iTeach Hebrew – Teacher Logins (PRIVATE)" in Alex's Drive holds one row per teacher.
This script, attached to that sheet, does two jobs: it answers the landing page's "Find your login details" form,
and it sends each teacher a welcome email with their logins, either right away or at a time you pick.

## 1. Add the script to the sheet
1. Open the sheet. Menu **Extensions → Apps Script**.
2. Delete everything in `Code.gs`, paste in the contents of `tools/apps-script/Code.gs`, and click **Save** (disk icon).
3. Close the Apps Script tab and **reload the sheet**. A new menu called **iTeach** appears.

## 2. Turn on the lookup for the landing page
1. In Apps Script: **Deploy → New deployment**. Click the gear icon and choose **Web app**.
2. Set **Execute as: Me** and **Who has access: Anyone**. ("Anyone" means anyone can *ask*. The script only answers
   when the email and last name match, and it never shares the sheet itself.)
3. Click **Deploy**, approve the Google permission screens, and copy the **Web app URL** (it ends in `/exec`).
4. Paste that URL into `index.html` at `const LOOKUP_URL = "";`, then commit and push.

If you change `Code.gs` later: **Deploy → Manage deployments → Edit (pencil) → Version: New version → Deploy**.
The URL stays the same.

## 3. Send the welcome emails
From the **iTeach** menu in the sheet:
- **1. Send a test email to me**: sends the first teacher's email to *you* only, so you can check how it looks.
- **2. Schedule welcome emails…**: type a date and time like `2026-12-01 09:00`. Google sends the emails at that time
  (sometimes up to about 15 minutes later).
- **Show / cancel scheduled send**: see or cancel what is scheduled.
- **Send welcome emails now**: sends right away, after asking you to confirm.

Each email that goes out writes the date into the **Email sent** column, and nobody gets the email twice.
To send a teacher's email again, clear their **Email sent** cell. Rows with no email address are skipped.

## Editing teachers
Just edit the sheet. The lookup and the emails always read the current sheet.
Keep the column headers in row 1 exactly as they are.
