import type { INodeProperties, INodePropertyOptions } from 'n8n-workflow';

export const description: INodePropertyOptions = {
	name: 'Get',
	value: 'get',
	description: 'Get an organization seal (metadata only; use Get Image for the image)',
	action: 'Get an organization seal',
	routing: {
		request: {
			method: 'GET',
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
				operation: ['get'],
			},
		},
		description: 'The ID of the seal to retrieve',
	},
];
