import type { INodeProperties, INodePropertyOptions } from 'n8n-workflow';

export const description: INodePropertyOptions = {
	name: 'List',
	value: 'list',
	description: 'Get the active organization seals of the company',
	action: 'List organization seals',
	routing: {
		request: {
			method: 'GET',
			url: '/seals',
		},
		output: {
			postReceive: [
				{
					type: 'rootProperty',
					properties: {
						property: 'seals',
					},
				},
			],
		},
	},
};

export const fields: INodeProperties[] = [
	{
		displayName: 'Filters',
		name: 'filters',
		type: 'collection',
		placeholder: 'Add Filter',
		default: {},
		displayOptions: {
			show: {
				resource: ['seal'],
				operation: ['list'],
			},
		},
		options: [
			{
				displayName: 'Include Revoked',
				name: 'includeRevoked',
				type: 'boolean',
				default: false,
				description: 'Whether to include revoked seals',
				routing: {
					send: {
						type: 'query',
						property: 'include_revoked',
						value: '={{$value ? "true" : "false"}}',
					},
				},
			},
			{
				displayName: 'Workspace ID',
				name: 'workspaceId',
				type: 'string',
				default: '',
				description: 'Only return seals scoped to this workspace',
				routing: {
					send: {
						type: 'query',
						property: 'workspace_id',
					},
				},
			},
		],
	},
];
