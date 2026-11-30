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
The email goes only to the people **ticked** in the **Send in next batch** column. That way each training group gets it on its own day.
From the **iTeach** menu in the sheet:
- **Add the "Send in next batch" checkboxes**: do this once. It adds the column at the end of the sheet.
- Tick the people who should get the next email.
- **1. Send a test email to me**: sends the first ticked person's email to *you* only, with no BCC, so you can check how it looks.
- **2. Schedule welcome emails (Israel time)…**: type a date and time like `2026-12-02 13:00`. It shows you exactly who will get it before you confirm. Google sends at that time, sometimes up to about 15 minutes later.
- **Show / cancel scheduled send**: see or cancel what is scheduled.
- **Send welcome emails now**: sends right away, after showing the list and asking you to confirm.

Each email that goes out writes the date into the **Email sent** column, and nobody gets the email twice.
For the next group, tick the new people and schedule again.

**BCC:** `CONFIG.bcc` at the top of the script lists who gets a hidden copy of every welcome email. It's empty in this
public repo; fill it in the copy you paste into the sheet.

## Editing teachers
Just edit the sheet. The lookup and the emails always read the current sheet.
Keep the column headers in row 1 exactly as they are.
