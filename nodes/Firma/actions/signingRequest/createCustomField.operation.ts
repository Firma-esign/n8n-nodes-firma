import type { INodeProperties, INodePropertyOptions } from 'n8n-workflow';

export const description: INodePropertyOptions = {
	name: 'Create Custom Field',
	value: 'createCustomField',
	description: 'Add a custom field definition to a signing request',
	action: 'Create custom field',
	routing: {
		request: {
			method: 'POST',
			url: '=/signing-requests/{{$parameter.signingRequestId}}/custom-fields',
		},
	},
};

export const fields: INodeProperties[] = [
	{
		displayName: 'Signing Request ID',
		name: 'signingRequestId',
		type: 'string',
		required: true,
		default: '',
		displayOptions: {
			show: {
				resource: ['signingRequest'],
				operation: ['createCustomField'],
			},
		},
	},
	{
		displayName: 'Field Label',
		name: 'fieldName',
		type: 'string',
		required: true,
		default: '',
		displayOptions: {
			show: {
				resource: ['signingRequest'],
				operation: ['createCustomField'],
			},
		},
		description: 'Display label of the custom field (1-100 characters)',
		routing: {
			send: {
				type: 'body',
				property: 'field_label',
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
				resource: ['signingRequest'],
				operation: ['createCustomField'],
			},
		},
		options: [
			{
				displayName: 'Field Key',
				name: 'fieldKey',
				type: 'string',
				default: '',
				description: 'Machine-readable name (lowercase letters, digits and underscores, max 50 characters). Generated from the label when not set.',
				routing: {
					send: {
						type: 'body',
						property: 'field_name',
					},
				},
			},
		],
	},
];
