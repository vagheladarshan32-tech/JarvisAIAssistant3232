# JARVIS CALLING — WhatsApp + AI workflow

This folder contains the source for an automatic WhatsApp Business webhook, AI message parsing, voice-note transcription, private Drive audio retention, CRM updates, and daily Gmail reminders. This repository is source code only: the live Meta webhook, OpenAI key, Apps Script deployment, and scheduled reminder must still be configured in the owner's accounts.

## Files

- `worker.mjs`: Cloudflare Worker receives Meta GET verification and signed POST webhook messages. Checks `X-Hub-Signature-256` using the Meta App Secret before forwarding to Google Apps Script.
- `WA_BRIDGE.gs`: **separate standalone** Google Apps Script project; receives only Worker-forwarded messages bearing a shared secret and an approved sender; writes call notes and follow-ups into the existing JARVIS CALLING Sheet. It never edits the existing CRM Apps Script project directly.
- CRM files above this directory (`../Index.html` and `../JARVIS_WEB.gs`) show each private audio file, transcript, AI summary, follow-up time, and processing status in WhatsApp Audio.

## Existing project safety

- Original CUSTOMER LIST / DAILY CALLING / FOLLOW UP records are **not cleared or overwritten in bulk**. Customer additions are by unique mobile, call logs append (or consume one empty initial queue row), audio records go to separate WHATSAPP AUDIO tab, message audit to WHATSAPP INBOX.
- Google Drive audio folder is private by default; CRM only links to files that the signed-in Google account can access.
- Source repository is public. **Do not put any API key, Meta token, phone number owner list, private message, or customer export in this repo.**
- The existing CRM Web App continues to require the authorized Google account. Never publish customer data through GitHub Pages.

## Setup to do in Work Mode after owner signs in

1. First **back up** the existing Google Sheet and Apps Script versions before deployment.
2. Create a **new standalone Google Apps Script project** and paste `WA_BRIDGE.gs` as `Code.gs`. Run `wa_selfTest()` and `wa_setup()` as the sheet owner to create only the two extra tabs.
3. In its **Project Settings → Script Properties**, set:
   - `WA_FORWARD_SECRET`: one high-entropy random secret of at least 24 characters.
   - `WA_ALLOWED_SENDERS`: the **personal WhatsApp sender phone number(s)** that may send JARVIS instructions to the Business number, E.164 or 10-digit; comma-separated. This is not automatically the WhatsApp Business number. Messages from all other senders are ignored.
   - `WA_META_ACCESS_TOKEN`: long-lived WhatsApp Cloud API access token with permission to download media, stored **only** here.
   - `WA_GRAPH_VERSION`: a currently supported Graph API version; code defaults to `v23.0` and should be updated if deprecated.
   - `WA_OPENAI_API_KEY`: OpenAI API key for text understanding and Gujarati/Hindi/English voice-note transcription. Keep it in Script Properties, never in code or GitHub. API use is metered.
   - `WA_AI_MODEL`: optional text model; defaults to `gpt-4.1-mini`.
   - `WA_TRANSCRIPTION_MODEL`: optional transcription model; defaults to `gpt-4o-mini-transcribe`.
   - `WA_REMINDER_EMAIL`: your own Google account email for the daily due-call digest.
   - `WA_AUDIO_FOLDER_ID`: optional private Google Drive folder ID; otherwise the bridge creates one on the first audio.
4. Run `wa_setup()` and `wa_setupDailyReminders()` once as the sheet owner and authorize the requested Sheets, Drive, Mail, and external request permissions. This creates only the WhatsApp tabs, adds new audio metadata columns, and schedules one daily reminder for about 8 AM Asia/Kolkata. It does not clear existing records.
5. Deploy this **standalone** Apps Script: Web app → Execute as **Me** → access **Anyone**. Keep the resulting `/exec` URL private. The endpoint declines all requests lacking the shared secret. Do not use that deployment to serve the CRM interface.
6. In a Cloudflare account on Workers, create a Worker from `worker.mjs` and set **Secrets** (not plaintext variables visible in source):
   - `WA_META_APP_SECRET`: Meta developer app's App Secret.
   - `WA_VERIFY_TOKEN`: custom long random token entered in Meta webhook settings.
   - `WA_FORWARD_SECRET`: same shared secret as Apps Script.
   - `WA_APPS_SCRIPT_URL`: the standalone Apps Script `/exec` URL.
7. In Meta Developers, subscribe to **WhatsApp Business Account → messages** webhook, callback URL = Worker URL, verify token = `WA_VERIFY_TOKEN`. Meta will check GET challenge, and signed POST messages must arrive.
8. If your WhatsApp Business number is still active in the mobile app, use an officially supported Business App/Cloud API coexistence onboarding route if Meta offers it for your account. Do not deregister or uninstall the current app just to attempt the API migration. Eligibility and any provider fees depend on Meta's current onboarding rules.
9. Update the existing CRM Apps Script project with the current `../JARVIS_WEB.gs` and `../Index.html`, then deploy a **new CRM Web App version**. Keep existing `Code.gs` and customer records.
10. After onboarding, verify the webhook, approved sender filter, duplicate-message handling, text call log, follow-up, transcription, private Drive access, and daily email reminder before using it for live work.

## Completely free manual fallback (no Meta connection required)

The existing authenticated CRM has a **Paste WhatsApp** button in the latest `../Index.html`. Copy the text of an `ADD CUSTOMER`, `CALL DONE`, `CALL BACK` or `FOLLOWUP` command from WhatsApp and paste it into the CRM; `jc_importWhatsAppText` in `../JARVIS_WEB.gs` saves the entry using the existing Google Account security checks and duplicate-mobile validation. This is a **manual paste**, not an automatic read of WhatsApp. It becomes available after the CRM Apps Script HTML and backend are redeployed.

## Use from an approved personal WhatsApp sender

Send these messages **to the JARVIS WhatsApp Business number** from a number listed in `WA_ALLOWED_SENDERS`. The sender allowlist protects the CRM from unapproved numbers.

Send the following as WhatsApp text to the JARVIS Business number:

```text
ADD CUSTOMER
Name: RAVI BHAI
Mobile: 9876543210
Bike: GLAMOUR
```

```text
CALL DONE 9876543210: Spoke to customer
CALL BACK 9876543210: Call in the evening
FOLLOWUP 9876543210 2026-12-10 11:30: Call again
RECOVERY 9876543210 2026-12-12
```

For a **voice-note call report**, send `SELECT 9876543210` (or `SELECT Rajbhai` if that name uniquely matches one saved customer) first, followed by the voice note within 12 hours from the same sender. The system stores the original privately in Drive, transcribes it, summarizes the conversation, logs the call, and saves a clear next-call date/time when spoken. If the customer cannot be matched or the date is vague, the audio/transcript remains in the review queue and no date is invented. The CRM's WhatsApp Audio page displays the source audio, transcript, summary, follow-up and AI status.

Natural-language text notes can also include a saved customer name/mobile and the call result, for example: `Rajbhai 9876543210 called. He will visit tomorrow at 3 pm; call if he does not arrive.` AI returns a structured record; ambiguous or unmatched messages are left for review. Exact `ADD CUSTOMER`, `CALL DONE`, `CALL BACK`, `FOLLOWUP`, `RECOVERY` and `SELECT` commands remain supported.

## Costs, privacy, and setup limits

- The live API integration is not active until the owner completes Meta onboarding, sets the secrets, and deploys both Apps Script and Worker.
- Text parsing and voice transcription require a valid OpenAI API key; usage is metered. The transcription model currently lists an estimated price of $0.003 per minute; text parsing is billed separately. Check the provider pricing before enabling it.
- The daily reminder is an email digest at about 8 AM Asia/Kolkata. Gmail push notifications on the phone depend on Android/Gmail notification settings; this source does not silently install an Android app or guarantee an OS-level push alert.
- Natural language AI is intentionally conservative: it does not make up customer identities or follow-up dates. Review items marked `NEEDS REVIEW` in WHATSAPP INBOX and provide a clear phone number/date on WhatsApp.
- Cloudflare, Google Apps Script/Drive quotas, and Meta pricing may apply. No guaranteed zero ongoing cost.
- Audio capture and personal customer information require an appropriate consent/privacy process. Only authorized staff should have access to the Drive folder and sheet.
- Webhook requests to Apps Script may time out; retry handling uses WhatsApp message IDs in WHATSAPP INBOX, but end-to-end exactly-once delivery is not guaranteed. Verify sheet outcomes before using in production.
- Never place secrets in screenshots, messages or public code. Confirm billable actions before proceeding.

## Deployment checklist

- [ ] Configure the Meta webhook and supported Business App/Cloud API onboarding.
- [ ] Set private Script Properties in the standalone bridge and Cloudflare Worker secrets.
- [ ] Run `wa_setup()`, then `wa_setupDailyReminders()`.
- [ ] Deploy the bridge and worker, then configure the Meta `messages` webhook.
- [ ] Update and deploy a new CRM Apps Script version with the transcript/summary display.
- [ ] Verify each path with an approved test sender before live customer use.
