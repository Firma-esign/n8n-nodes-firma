import type { INodePropertyOptions } from 'n8n-workflow';

/**
 * Webhook events, shared by the trigger and the webhook Create and Update operations.
 * Sorted by name. The "(Not Sent)" events are accepted by the API but Firma does not currently send them; they stay
 * selectable because saved workflows may hold them. scripts/check-api.mjs keeps this list equal to the API's events.
 */
export const webhookEventOptions: INodePropertyOptions[] = [
	{ name: 'Domain Verification Failed', value: 'domain.verification.failed' },
	{ name: 'Domain Verified', value: 'domain.verified' },
	{ name: 'Organization Seal Created', value: 'organization_seal.created' },
	{ name: 'Organization Seal Deleted', value: 'organization_seal.deleted' },
	{ name: 'Organization Seal Erased', value: 'organization_seal.erased' },
	{ name: 'Organization Seal Updated', value: 'organization_seal.updated' },
	{ name: 'Signing Request Cancelled', value: 'signing_request.cancelled' },
	{ name: 'Signing Request Certificate Generated', value: 'signing_request.certificate.generated' },
	{ name: 'Signing Request Completed', value: 'signing_request.completed' },
	{ name: 'Signing Request Created', value: 'signing_request.created' },
	{ name: 'Signing Request Deleted', value: 'signing_request.deleted' },
	{ name: 'Signing Request Document Updated (Not Sent)', value: 'signing_request.document.updated' },
	{ name: 'Signing Request Expired', value: 'signing_request.expired' },
	{ name: 'Signing Request Field Filled (Not Sent)', value: 'signing_request.field.filled' },
	{ name: 'Signing Request Recipient Added (Not Sent)', value: 'signing_request.recipient.added' },
	{ name: 'Signing Request Recipient Declined', value: 'signing_request.recipient.declined' },
	{ name: 'Signing Request Recipient Identity Changed', value: 'signing_request.recipient.identity_changed' },
	{ name: 'Signing Request Recipient Signed', value: 'signing_request.recipient.signed' },
	{ name: 'Signing Request Recipient Updated (Not Sent)', value: 'signing_request.recipient.updated' },
	{ name: 'Signing Request Reminder Sent', value: 'signing_request.reminder.sent' },
	{ name: 'Signing Request Seal Applied', value: 'signing_request.seal.applied' },
	{ name: 'Signing Request Seal Paused', value: 'signing_request.seal.paused' },
	{ name: 'Signing Request Seal Swapped', value: 'signing_request.seal.swapped' },
	{ name: 'Signing Request Sent', value: 'signing_request.sent' },
	{ name: 'Signing Request Updated', value: 'signing_request.updated' },
	{ name: 'Signing Request Viewed', value: 'signing_request.viewed' },
	{ name: 'Template Created (Not Sent)', value: 'template.created' },
	{ name: 'Template Deleted (Not Sent)', value: 'template.deleted' },
	{ name: 'Template Field Added (Not Sent)', value: 'template.field.added' },
	{ name: 'Template Updated', value: 'template.updated' },
	{ name: 'Template Used', value: 'template.used' },
	{ name: 'Workspace Created', value: 'workspace.created' },
	{ name: 'Workspace Deleted (Not Sent)', value: 'workspace.deleted' },
	{ name: 'Workspace Updated', value: 'workspace.updated' },
];

export const webhookEventsDescription =
	'Events marked (Not Sent) are accepted by the API, but Firma does not currently send them';
