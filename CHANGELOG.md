# Changelog

## 0.2.1 (2026-12-15)

- The Firma Trigger now explains how to fix `403 PROTECTED_KEY_REQUIRED` when activating an account-wide webhook. Fill in Workspace ID or use your account admin API key (the protected workspace key).
- If a stored account-wide webhook blocks activation, the Firma Trigger names the webhook in the error and explains how to resolve it.
- The Firma Trigger now logs a warning when a webhook is missing during activation or deactivation.
- The trigger and Webhook Create explain when Workspace ID can be left empty. Webhook List explains that leaving it empty lists only account-wide webhooks and requires the account admin API key.
- Webhook Rotate Secret (Company) and Secret Status (Company) now show the account admin API key requirement.
- Offline trigger tests cover the activation error, workspace scoping and webhook ID storage.

## 0.2.0 (2026-10-19)

Brings the node to Firma API 01.40.02. Saved 0.1.x workflows keep loading (checked by `npm test` against the 0.1.2 build).

New:
- Document resource: Upload (PDF or DOCX up to 50 MB) returns a `document_id` for creates and document operations
- Multi-document operations: signing request Add, Update, Reorder, Remove and Download Document; template Add, Update, Reorder and Remove Document
- Signing request and template creates accept Uploaded Document IDs; template Create and Replace Document accept an uploaded document ID
- Organization Seal resource (read and revoke): List, Get, Get Image, Get Access Log, Get Applications, Revoke
- Seal participants on signing request creates, Create Without Template Seals, and Remove Seal Participant
- Allow Decline and Show Save for Later on signing requests, templates and workspace settings
- Catalan (`ca`) in every language list
- Seven seal webhook events (`organization_seal.*`, `signing_request.seal.*`) in the trigger and webhook operations
- Company language, account owner, account owner email and website on Update (Partial) and Update (Full)

Fixed (these operations failed against the API in 0.1.x):
- Signing request and template Update (Full) now send name, description and expiration under `signing_request_properties` / `template_properties`
- JWT generate operations send `companies_workspaces_templates_id` / `companies_workspaces_signing_requests_id`; revoke operations send the JWT ID as `jwt_id`
- Create Custom Field sends `field_label` (and an optional Field Key as `field_name`); the signing request and template Field Value parameter is removed (the API creates a definition, with no value); on workspaces Field Value is sent as the preset value
- Company Update (Full) requires Account Owner, Account Owner Email and Website, as the API does
- Trigger: the orphan webhook lookup filters by URL and by the trigger's workspace, so a workspace-scoped webhook is found again

Changed:
- One shared webhook event list for the trigger, webhook Create and webhook Update. Eight events the API accepts but Firma does not send are kept for saved workflows and labelled "(Not Sent)"
- Template-based creates inherit the template's organization seals since API 01.39.01 and can answer `409 SEAL_UNAVAILABLE` or `503 SEALS_DISABLED`; use Create Without Template Seals to opt out
- Email template type and language descriptions list the valid values
- `npm test` checks every route, body key, event and language against the vendored OpenAPI spec and the 0.1.2 saved-workflow contract, and runs offline body tests; the publish workflow runs it, and a weekly workflow runs the check against the live spec

## 0.1.2 (2026-08-20)

- Remove unsupported `subcategories` from node codex file (n8n review feedback)

## 0.1.1 (2026-08-17)

- Implement Return All pagination for all list operations
- Implement document upload (base64), recipients, and settings body assembly for create operations
- Mask JWT token fields as passwords
- Alphabetize option lists per n8n linting rules
- Switch to OIDC trusted publishing

## 0.1.0 (2026-08-17)

Initial release.

- 83 operations across 8 resources (Signing Request, Template, Webhook, Workspace, Company, Domain, Email Template, JWT)
- Webhook trigger node with 27 event types and HMAC-SHA256 signature validation
- Fully declarative node style with zero runtime dependencies
- Light and dark icon variants
- Orphan webhook recovery in trigger lifecycle
- Published with provenance via GitHub Actions
