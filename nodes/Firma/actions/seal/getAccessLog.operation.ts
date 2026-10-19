import type { INodeProperties, INodePropertyOptions } from 'n8n-workflow';

export const description: INodePropertyOptions = {
	name: 'Get Access Log',
	value: 'getAccessLog',
	description: 'Get the access log of a seal lineage (creation, replacement, revocation, rename and image reads)',
	action: 'Get an organization seal access log',
	routing: {
		request: {
			method: 'GET',
			url: '=/seals/{{$parameter.sealId}}/access-log',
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
				operation: ['getAccessLog'],
			},
		},
		description: 'The ID of the seal',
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
				resource: ['seal'],
				operation: ['getAccessLog'],
			},
		},
		description: 'Max number of results to return',
		hint: 'The API returns at most 100 per call',
		routing: {
			send: {
				type: 'query',
				property: 'limit',
			},
		},
	},
	{
		displayName: 'Options',
		name: 'options',
		type: 'collection',
		placeholder: 'Add Option',
		default: {},
		displayOptions: {
			show: {
				resource: ['seal'],
				operation: ['getAccessLog'],
			},
		},
		options: [
			{
				displayName: 'Cursor',
				name: 'cursor',
				type: 'string',
				default: '',
				description:
					'The cursor value of a previous response, to get the next page of entries. The response cursor is null on the last page.',
				routing: {
					send: {
						type: 'query',
						property: 'cursor',
					},
				},
			},
		],
	},
];
