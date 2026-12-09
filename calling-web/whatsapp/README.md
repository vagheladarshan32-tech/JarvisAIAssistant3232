# JARVIS CALLING — WhatsApp Integration (free-first)

This folder contains optional **source code**. It is NOT live and has not been connected to Meta yet. No real customer messages have been processed by this bridge.

## Files

- `worker.mjs`: Cloudflare Worker receives Meta GET verification and signed POST webhook messages. Checks `X-Hub-Signature-256` using the Meta App Secret before forwarding to Google Apps Script.
- `WA_BRIDGE.gs`: **separate standalone** Google Apps Script project; receives only Worker-forwarded messages bearing a shared secret and an approved sender; writes to existing JARVIS CALLING Sheet. It never edits the existing CRM Apps Script project directly.
- CRM files above this directory (`../Index.html` and `../JARVIS_WEB.gs`) show saved audio by customer in the WhatsApp Audio page.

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
   - `WA_ALLOWED_SENDERS`: your **personal** WhatsApp sender phone number(s), E.164 or 10-digit; comma-separated. This is **not** the JARVIS Business number unless you intend to send from it.
   - `WA_META_ACCESS_TOKEN`: long-lived WhatsApp Cloud API access token with permission to download media, stored **only** here.
   - `WA_GRAPH_VERSION`: optionally the currently supported Graph API version; code defaults to `v23.0` and should be updated if deprecated.
   - `WA_AUDIO_FOLDER_ID`: optional private Google Drive folder ID; otherwise the bridge creates one on the first audio.
4. Deploy this **standalone** Apps Script: Web app → Execute as **Me** → access **Anyone**. Keep the resulting `/exec` URL private. The endpoint declines all requests lacking the shared secret. Do not use that deployment to serve the CRM interface.
5. In a Cloudflare account on Workers free plan, create a Worker from `worker.mjs` and set **Secrets** (not plaintext variables visible in source):
   - `WA_META_APP_SECRET`: Meta developer app's App Secret.
   - `WA_VERIFY_TOKEN`: custom long random token entered in Meta webhook settings.
   - `WA_FORWARD_SECRET`: same shared secret as Apps Script.
   - `WA_APPS_SCRIPT_URL`: the standalone Apps Script `/exec` URL.
6. In Meta Developers, subscribe to **WhatsApp Business Account → messages** webhook, callback URL = Worker URL, verify token = `WA_VERIFY_TOKEN`. Meta will check GET challenge, and signed POST messages must arrive.
7. **Important:** the JARVIS phone number already uses the WhatsApp Business mobile app. Use a supported **Coexistence / onboard Business App users** signup flow if eligible. Do **not** uninstall or deregister the existing WhatsApp Business app to attempt direct Cloud API setup. Coexistence onboarding may require Meta business approval, provider/Tech Provider permissions, or a provider that may charge. If free onboarding is not possible, stop rather than buying services or deleting account history.
8. Update the existing CRM Apps Script project with the current `../JARVIS_WEB.gs` and `../Index.html`, then deploy a **new CRM Web App version**. Keep existing `Code.gs` and records.
9. Test only after successful Meta onboarding: webhook GET challenge, text add, duplicate rejection, call DONE, follow-up, audio save, proper sender authorization, duplicate webhook retry, private Drive file access.

## Completely free manual fallback (no Meta connection required)

The existing authenticated CRM has a **Paste WhatsApp** button in the latest `../Index.html`. Copy the text of an `ADD CUSTOMER`, `CALL DONE`, `CALL BACK` or `FOLLOWUP` command from WhatsApp and paste it into the CRM; `jc_importWhatsAppText` in `../JARVIS_WEB.gs` saves the entry using the existing Google Account security checks and duplicate-mobile validation. This is a **manual paste**, not an automatic read of WhatsApp. It becomes available after the CRM Apps Script HTML and backend are redeployed.

## Message commands from an approved personal WhatsApp sender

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

For an **audio** message, send `SELECT 9876543210` first, followed by the voice note **within 12 hours from the same sending number**. The source audio is stored in private Drive and linked by customer mobile. An unselected audio is not guessed or linked; check WHATSAPP INBOX for `AUDIO NEEDS SELECT`.

## Current limitations, costs, and privacy

- This version stores original WhatsApp audio but **does not transcribe Gujarati voice notes**, infer call/recovery dates from audio, or auto-reply to messages. Those features need a compatible speech-recognition service and another explicit integration, subject to free quotas and consent.
- Text uses **exact commands**, not AI interpretation; avoid ambiguous short messages.
- Cloudflare Workers has a documented free plan with limits; Google Sheets, Apps Script, and Drive also have quotas. Meta Cloud API charging can apply depending on messaging use, category, and account; no guaranteed zero ongoing cost.
- Audio capture and personal customer information require an appropriate consent/privacy process. Only authorized staff should have access to the Drive folder and sheet.
- Webhook requests to Apps Script may time out; retry handling uses WhatsApp message IDs in WHATSAPP INBOX, but end-to-end exactly-once delivery is not guaranteed. Verify sheet outcomes before using in production.
- Never place secrets in screenshots, messages or public code. Confirm billable actions before proceeding.

## Code-only verification results

- The Apps Script source and Worker have passed JavaScript syntax checks in the authoring environment.
- Sample command parsing for ADD CUSTOMER, SELECT, CALL DONE, FOLLOWUP, and RECOVERY has been checked.
- **Not yet tested**: OAuth/Meta onboarding, real signed webhooks, media download, live spreadsheet writes, and final CRM deployment. These are to be tested in Work Mode.
