import type { INodeProperties, INodePropertyOptions } from 'n8n-workflow';

export const description: INodePropertyOptions = {
	name: 'Upsert (Company)',
	value: 'upsertCompany',
	description: 'Create or update a company email template',
	action: 'Upsert company email template',
	routing: {
		request: {
			method: 'PUT',
			url: '=/company/email-templates/{{$parameter.emailType}}',
		},
	},
};

export const fields: INodeProperties[] = [
	{
		displayName: 'Email Type',
		name: 'emailType',
		type: 'string',
		required: true,
		default: '',
		displayOptions: {
			show: {
				resource: ['emailTemplate'],
				operation: ['upsertCompany'],
			},
		},
		description: 'The email type. One of: signing_invite, next_signer, resend_notification, signing_expired, signing_cancelled, signing_declined, signing_declined_admin, signing_completed, signer_identity_changed.',
	},
	{
		displayName: 'Template Fields',
		name: 'templateFields',
		type: 'collection',
		placeholder: 'Add Field',
		default: {},
		displayOptions: {
			show: {
				resource: ['emailTemplate'],
				operation: ['upsertCompany'],
			},
		},
		options: [
			{
				displayName: 'Subject',
				name: 'subject',
				type: 'string',
				default: '',
				description: 'Email subject (max 500 characters). The API requires both Subject and Body.',
				routing: {
					send: { type: 'body', property: 'subject' },
				},
			},
			{
				displayName: 'Body',
				name: 'body',
				type: 'string',
				typeOptions: { rows: 5 },
				default: '',
				description: 'Email body HTML (max 50,000 characters). The API requires both Subject and Body.',
				routing: {
					send: { type: 'body', property: 'body' },
				},
			},
		],
	},
];
