import type { INodeProperties, INodePropertyOptions } from 'n8n-workflow';

export const description: INodePropertyOptions = {
	name: 'Revoke',
	value: 'revoke',
	description: 'Revoke an organization seal (company-scope seals require a protected API key)',
	action: 'Revoke an organization seal',
	routing: {
		request: {
			method: 'DELETE',
			url: '=/seals/{{$parameter.sealId}}',
		},
	},
};

export const fields: INodeProperties[] = [
	{
		displayName: 'Seal ID',
		name: 'sealId',
		type: 'string',
		required: true,
		default: '',
		displayOptions: {
			show: {
				resource: ['seal'],
				operation: ['revoke'],
			},
		},
		description: 'The ID of the seal to revoke',
	},
	{
		displayName: 'Stop Pending Signing Requests',
		name: 'stopPending',
		type: 'boolean',
		default: false,
		displayOptions: {
			show: {
				resource: ['seal'],
				operation: ['revoke'],
			},
		},
		description: 'Whether to cancel the pending signing requests that reference this seal',
		routing: {
			send: {
				type: 'query',
				property: 'stop_pending',
				value: '={{$value ? "true" : "false"}}',
			},
		},
	},
];
