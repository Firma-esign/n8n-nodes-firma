import type { INodeProperties, INodePropertyOptions } from 'n8n-workflow';

export const description: INodePropertyOptions = {
	name: 'Get Applications',
	value: 'getApplications',
	description: 'Get the signing requests where the seal was applied, is pending or was paused',
	action: 'Get organization seal applications',
	routing: {
		request: {
			method: 'GET',
			url: '=/seals/{{$parameter.sealId}}/applications',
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
				operation: ['getApplications'],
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
				operation: ['getApplications'],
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
				operation: ['getApplications'],
			},
		},
		options: [
			{
				displayName: 'Cursor',
				name: 'cursor',
				type: 'string',
				default: '',
				description:
					'The cursor value of a previous response, to get the next page of applications. The response cursor is null on the last page.',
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
