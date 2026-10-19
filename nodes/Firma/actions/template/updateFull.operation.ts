import type { INodeProperties, INodePropertyOptions } from 'n8n-workflow';

export const description: INodePropertyOptions = {
	name: 'Update (Full)',
	value: 'updateFull',
	description: 'Full update of a template (PUT)',
	action: 'Full update a template',
	routing: {
		request: {
			method: 'PUT',
			url: '=/templates/{{$parameter.templateId}}',
		},
	},
};

export const fields: INodeProperties[] = [
	{
		displayName: 'Template ID',
		name: 'templateId',
		type: 'string',
		required: true,
		default: '',
		displayOptions: {
			show: {
				resource: ['template'],
				operation: ['updateFull'],
			},
		},
	},
	{
		displayName: 'Name',
		name: 'name',
		type: 'string',
		required: true,
		default: '',
		displayOptions: {
			show: {
				resource: ['template'],
				operation: ['updateFull'],
			},
		},
		description: 'Name of the template (1-255 characters)',
		routing: {
			send: {
				type: 'body',
				property: 'template_properties.name',
			},
		},
	},
	{
		displayName: 'Additional Fields',
		name: 'additionalFields',
		type: 'collection',
		placeholder: 'Add Field',
		default: {},
		displayOptions: {
			show: {
				resource: ['template'],
				operation: ['updateFull'],
			},
		},
		options: [
			{
				displayName: 'Description',
				name: 'description',
				type: 'string',
				default: '',
				routing: {
					send: {
						type: 'body',
						property: 'template_properties.description',
					},
				},
			},
			{
				displayName: 'Expiration Hours',
				name: 'expirationHours',
				type: 'number',
				default: 0,
				routing: {
					send: {
						type: 'body',
						property: 'template_properties.expiration_hours',
					},
				},
			},
		],
	},
];
