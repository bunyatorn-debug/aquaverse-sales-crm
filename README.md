# Aquaverse Sales CRM — Sales Workspace V3

An authenticated sales workspace for Columbia Pictures Aquaverse. This repository contains the browser UI and locally served document assets. Customer records, database installers, provider credentials and workflow exports are maintained privately.

## Sales workflow

- Contacts & companies retains grouped contacts and the existing exact channel-set filters.
- Directory page sizes: 12, 25, 50 or 100 companies, with page navigation and a saved device preference.
- Recommended companies use transparent Rules V1 based on saved business categories, available email/phone fields and retained research links. Ranking runs over the complete filtered result before pagination. This release does not call an AI model or estimate conversion probability.
- Sales activities record channel, completed time in Bangkok, responsible salesperson, recorder, outcome and next follow-up.
- Funnel counts distinct sales cases from first recorded contact through response, interest and deal. Repeated activities within a case count once. Email open/click signals never imply interest.
- Conversations includes provider-neutral email composition, email status, call/activity history and the existing LINE inbox with resizable layouts.
- Quotations follow the supplied Aquaverse document style, with bilingual PDF download, print and blank forms. Issuance requires confirmation and locks saved commercial details; revisions start a new draft.

## Team and profiles

Every teammate signs in with an individual account. Managers create invitations for approved company email addresses, then share the CRM sign-in link. Invitations are logical access authorizations; this release does not send invitation emails. A verified sign-in matching the pending invitation enrolls the teammate.

Managers can change roles and suspend access. Existing records stay in the CRM. The server checks current membership and case ownership on each request, including already signed-in users. Self-lockout and last-manager protections are enforced by the private backend.

My Profile stores a display name, work phone and plain-text signature. The verified sign-in email is read-only and provides the Reply-To identity for Brevo messages. Signatures are visible in the composer before confirmation.

## Email capabilities

Opening Gmail or downloading an `.eml` creates a draft. Staff send it and record the completed action themselves.

Brevo is the first company sending adapter in the universal email infrastructure. Managers see the connection state, discovered approved senders, a daily CRM limit and an enable/pause control. Credentials stay in n8n. Sending requires current account and sender verification, an active worker and an explicitly confirmed user request. No key is accepted by the browser UI.

The existing private Gmail integration remains compatible. Its direct sending and reply synchronization require an authorized mailbox, OAuth credentials and a current worker heartbeat. The UI keeps sending unavailable until server requirements are met. Queued, provider-accepted, replied and uncertain outcomes have distinct states. Provider acceptance is not a delivery receipt. Opens and clicks are signals rather than proof that a person read the message.

Brevo V3 supports one recipient and plain text. Replies arrive in the salesperson's company inbox and can be logged in the customer case. Automatic reply ingestion, tracking and attachments are not enabled for this adapter. To send a quotation PDF, download the issued document from the composer, attach it in the normal company mailbox, send there and log the completed email. Opening a draft or downloading a PDF never records an email as sent.

## Deployment

Deploy this repository to the existing HTTPS host. Install the private database release before relying on new server capabilities. Feature checks explain a missing database or mailbox integration.

Authentication remains in `cloud_auth.js`; public connection settings remain in `config.js`. Never put service-role credentials, Gmail tokens, customer exports or private SQL/workflow packages in this repository.

PDF generation uses self-hosted `pdf-lib`, Montserrat and Noto Sans Thai assets. Their licenses and versions are in `vendor/`. Downloaded PDFs render pages as images; browser Print can produce selectable text.

Release: V3.0.0 · 21 December 2026. The frontend retains Quotation V2.1.3 validation behavior: required fields stop showing red when complete and valid.
