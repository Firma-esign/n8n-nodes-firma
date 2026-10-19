import type { INodeProperties, INodePropertyOptions } from 'n8n-workflow';

export const description: INodePropertyOptions = {
	name: 'Delete (Company)',
	value: 'deleteCompany',
	description: 'Delete a company email template',
	action: 'Delete company email template',
	routing: {
		request: {
			method: 'DELETE',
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
				operation: ['deleteCompany'],
			},
		},
		description: 'The email type to delete. One of: signing_invite, next_signer, resend_notification, signing_expired, signing_cancelled, signing_declined, signing_declined_admin, signing_completed, signer_identity_changed.',
	},
];
