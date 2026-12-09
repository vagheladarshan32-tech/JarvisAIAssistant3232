# JARVIS CALLING — 2026-12-10 audit

## Backups

- Google Sheet private backup: https://docs.google.com/spreadsheets/d/146ZtvWB7zXUwu9kFahwcyHyZnMJALdbhh_eQoxxKZQg/edit
- Exact pre-change GitHub backup branch: `backup/pre-final-2026-12-10` (commit `1acc5f230e090e23cf4e0f20af7219272f0b3c5f`).
- No existing customer row was modified or deleted during this review.

## Changes in this review branch

- Avoid overwriting dates, time formatting and validations when recalculating customer calling totals.
- Safer display of malformed/formatted totals.
- Add `RECOVERY <mobile> YYYY-MM-DD` command to authenticated manual paste.
- Recognize `PENDING` and `NOT CALLED` as queued WhatsApp call rows.
- Avoid inserting a second FOLLOW UP row for the same WhatsApp call ID.
- Clarify Daily Calling `CALL PENDING` filter.

## Deployment status

GitHub source updates are not an Apps Script deployment. The existing CRM Apps Script project, its source and current deployment must be backed up and compared through an authenticated Google Apps Script editor. The connector available in this session does not expose Apps Script deployments or Cloudflare/Meta account configuration, so **live production deployment and WhatsApp Coexistence were not performed**. Keep the existing GitHub Pages redirect unchanged until the correct live `/exec` URL is verified.

## Security/feature limitations

- WhatsApp audio is stored as a private Drive file only after approved-sender and selected-customer checks; no Gujarati/Hindi transcription implementation is included yet.
- Do not confuse synthetic code tests with real webhook, OAuth, customer write or WhatsApp account tests.
- Do not deregister the WhatsApp Business mobile app or enable billable products.
- No live secrets, media files, sender lists or customer rows are stored in this repository.

## Before merge / production

Run isolated static and synthetic tests; compare against the actual Apps Script editor contents and back up the Apps Script project; deploy Apps Script version after authorization; verify actual UI and data flows. Configure Meta Coexistence and Cloudflare only after owner login/OTP and any billing terms have been checked.
