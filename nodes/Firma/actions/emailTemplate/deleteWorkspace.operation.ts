import type { INodeProperties, INodePropertyOptions } from 'n8n-workflow';

export const description: INodePropertyOptions = {
	name: 'Delete (Workspace)',
	value: 'deleteWorkspace',
	description: 'Delete a workspace email template',
	action: 'Delete workspace email template',
	routing: {
		request: {
			method: 'DELETE',
			url: '=/workspace/{{$parameter.workspaceId}}/email-templates/{{$parameter.emailType}}',
		},
	},
};

export const fields: INodeProperties[] = [
	{
		displayName: 'Workspace ID',
		name: 'workspaceId',
		type: 'string',
		required: true,
		default: '',
		displayOptions: {
			show: {
				resource: ['emailTemplate'],
				operation: ['deleteWorkspace'],
			},
		},
	},
	{
		displayName: 'Email Type',
		name: 'emailType',
		type: 'string',
		required: true,
		default: '',
		displayOptions: {
			show: {
				resource: ['emailTemplate'],
				operation: ['deleteWorkspace'],
			},
		},
		description: 'The email type to delete. One of: signing_invite, next_signer, resend_notification, signing_expired, signing_cancelled, signing_declined, signing_declined_admin, signing_completed, signer_identity_changed.',
	},
];
