# JARVIS CALLING — Customer CRM Website

A responsive Google Sheets-backed web app with a Google Apps Script server and mobile-friendly HTML interface.

## Features

- Dashboard: customers, call count, today's follow-ups, overdue
- Customer directory, search and duplicate mobile validation
- Add customer and automatically queue in Daily Calling
- Call status, conversation, recovery date, follow-up date & any minute time selection
- Each call gets unique CALL ID and linked Follow Up entry
- Mark follow-ups DONE, add notes, reschedule
- Sync existing customer and calling records
- Google-account authorization via allowlist and spreadsheet permissions

## Google Sheet

https://docs.google.com/spreadsheets/d/1gQWIh4q-sysvhcOKzuvFQ2SpHRz-wJFSJ7QvoYRGXFE/edit

## Installation — Google Apps Script

1. Open Google Sheet > Extensions > Apps Script.
2. **Back up existing Code.gs.** Do not delete your current sheets, data, or working automation.
3. Create a **new Script** named JARVIS_WEB and paste [JARVIS_WEB.gs](./JARVIS_WEB.gs). Keep existing Code.gs separately.
4. Create a **new HTML** file named Index and paste [Index.html](./Index.html). In Apps Script enter the filename as Index (not Index.html.html).
5. In JARVIS_WEB.gs, update allowedEmails if staff need access. Only authorized Google accounts should be listed.
6. Run **jc_setupWeb** once and authorize permissions. Creates a hidden JARVIS TIME OPTIONS tab with every-minute time selections and fixes invalid 01:50 PM warnings.
7. Run **jc_sync** once to transfer existing customers into Daily Calling and eligible scheduled calls into Follow Up.
8. Deploy > New deployment > Web app.
9. Choose **Execute as: User accessing the web app** and **Who has access: Anyone with Google account** (or more restrictive). Never deploy anonymously. Share the source Sheet with any permitted staff. Their account must be on allowedEmails.
10. Deploy, authorize, and open the Google Apps Script URL ending in /exec. This is your LIVE website URL.

Official Google guide: https://developers.google.com/apps-script/guides/web

## Data flow

CUSTOMER LIST -> new customer queued in DAILY CALLING -> call logged with status/conversation -> Next Follow-up Date added -> FOLLOW UP entry -> status/notes updated and schedule synchronized.

## Hosting & security

GitHub is **source control**, not the runtime backend. GitHub Pages cannot call google.script.run, so the real website MUST be deployed from Google Apps Script. Customer phone numbers are **not** stored in GitHub. Google Sheets access is limited by account permissions. The code uses an authorized-email allowlist.

## Compatibility

Functions for the website are named jc_* to avoid collisions with your existing JARVIS Apps Script. The sole unprefixed web entrypoint is doGet(). If your project already has a doGet() function, merge the web route rather than defining it twice.

## Notes

- This repository's source files have been created, but the Google Apps Script deployment has **not** been executed by ChatGPT.
- Direct changes in Google Sheets can be imported with the website's Sync Sheet button.
- No voice recording, WhatsApp messaging or Android dialer automation is included.
- For privacy, never place your real customer data, API keys or passwords in a public repository.

Source files: [Index.html](./Index.html), [JARVIS_WEB.gs](./JARVIS_WEB.gs).
