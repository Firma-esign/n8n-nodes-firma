import type { INodeProperties, INodePropertyOptions } from 'n8n-workflow';

import { firmaPagination } from '../../GenericFunctions';

export const description: INodePropertyOptions = {
	name: 'List',
	value: 'list',
	description: 'List webhooks for a workspace. Listing without a Workspace ID returns only account-wide webhooks and needs your account admin API key (the protected workspace key).',
	action: 'List webhooks',
	routing: {
		request: {
			method: 'GET',
			url: '/webhooks',
		},
		send: {
			paginate: '={{ $parameter["returnAll"] }}',
		},
		operations: firmaPagination,
		output: {
			postReceive: [
				{
					type: 'rootProperty',
					properties: {
						property: 'results',
					},
				},
			],
		},
	},
};

export const fields: INodeProperties[] = [
	{
		displayName: 'Return All',
		name: 'returnAll',
		type: 'boolean',
		default: false,
		displayOptions: {
			show: {
				resource: ['webhook'],
				operation: ['list'],
			},
		},
		description: 'Whether to return all results or only up to a given limit',
	},
	{
		displayName: 'Limit',
		name: 'limit',
		type: 'number',
		default: 50,
		typeOptions: {
			minValue: 1,
		},
		displayOptions: {
			show: {
				resource: ['webhook'],
				operation: ['list'],
				returnAll: [false],
			},
		},
		description: 'Max number of results to return',
		routing: {
			send: {
				type: 'query',
				property: 'page_size',
			},
		},
	},
	{
		displayName: 'Filters',
		name: 'filters',
		type: 'collection',
		placeholder: 'Add Filter',
		default: {},
		displayOptions: {
			show: {
				resource: ['webhook'],
				operation: ['list'],
			},
		},
		options: [
			{
				displayName: 'Workspace ID',
				name: 'workspaceId',
				type: 'string',
				default: '',
				description: 'Filter by workspace. Leave empty to list only account-wide webhooks. This needs your account admin API key (the protected workspace key).',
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
