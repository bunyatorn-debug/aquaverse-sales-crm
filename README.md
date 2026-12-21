# Aquaverse Sales CRM — Sales Workspace V2

An authenticated sales workspace for Columbia Pictures Aquaverse. This repository contains the browser UI and locally served document assets. Customer records, database installers, provider credentials and workflow exports are maintained privately.

## Sales workflow

- Contacts & companies retains grouped contacts and the existing exact channel-set filters.
- Directory page sizes: 12, 25, 50 or 100 companies, with page navigation and a saved device preference.
- Recommended companies use transparent Rules V1 based on saved business categories, available email/phone fields and retained research links. Ranking runs over the complete filtered result before pagination. This release does not call an AI model or estimate conversion probability.
- Sales activities record channel, completed time in Bangkok, responsible salesperson, recorder, outcome and next follow-up.
- Funnel counts distinct sales cases from first recorded contact through response, interest and deal. Repeated activities within a case count once. Email open/click signals never imply interest.
- Conversations includes Gmail composition, email status, call/activity history and the existing LINE inbox with resizable layouts.
- Quotations follow the supplied Aquaverse document style, with bilingual PDF download, print and blank forms. Issuance requires confirmation and locks saved commercial details; revisions start a new draft.

## Email capabilities

Opening Gmail or downloading an `.eml` creates a draft. Staff send it and record the completed action themselves.

Direct CRM sending and reply synchronization require the private Gmail integration, an authorized mailbox, OAuth credentials and a current worker heartbeat. The UI keeps sending unavailable until these requirements are met. Queued, provider-accepted, replied and uncertain outcomes have distinct states. Opens and clicks are signals rather than proof that a person read the message.

The initial worker supports one recipient and an optional tracked HTTPS link. Attach a downloaded quotation through Gmail when a PDF attachment is needed. Provider setup and a controlled acceptance test are separate from deploying these static files.

## Deployment

Deploy this repository to the existing HTTPS host. Install the private database release before relying on new server capabilities. Feature checks explain a missing database or mailbox integration.

Authentication remains in `cloud_auth.js`; public connection settings remain in `config.js`. Never put service-role credentials, Gmail tokens, customer exports or private SQL/workflow packages in this repository.

PDF generation uses self-hosted `pdf-lib`, Montserrat and Noto Sans Thai assets. Their licenses and versions are in `vendor/`. Downloaded PDFs render pages as images; browser Print can produce selectable text.

Release: V2.0.0 · 21 December 2026.
