import type { INodeProperties, INodePropertyOptions } from 'n8n-workflow';

export const description: INodePropertyOptions = {
	name: 'Get Image',
	value: 'getImage',
	description: 'Get the rendered seal image as a base64 PNG data URI (rate limited to 60 per minute; each read is audit-logged)',
	action: 'Get an organization seal image',
	routing: {
		request: {
			method: 'GET',
			url: '=/seals/{{$parameter.sealId}}/image',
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
				operation: ['getImage'],
			},
		},
		description: 'The ID of the seal',
	},
];
