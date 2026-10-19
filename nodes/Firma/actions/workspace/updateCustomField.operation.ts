import type { INodeProperties, INodePropertyOptions } from 'n8n-workflow';

import { buildCustomFieldBody } from './createCustomField.operation';

export const description: INodePropertyOptions = {
	name: 'Update Custom Field',
	value: 'updateCustomField',
	description: 'Update a custom field in a workspace',
	action: 'Update workspace custom field',
	routing: {
		request: {
			method: 'PUT',
			url: '=/workspace/{{$parameter.workspaceId}}/custom-fields/{{$parameter.customFieldId}}',
		},
		send: {
			preSend: [buildCustomFieldBody],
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
				resource: ['workspace'],
				operation: ['updateCustomField'],
			},
		},
	},
	{
		displayName: 'Custom Field ID',
		name: 'customFieldId',
		type: 'string',
		required: true,
		default: '',
		displayOptions: {
			show: {
				resource: ['workspace'],
				operation: ['updateCustomField'],
			},
		},
	},
	{
		displayName: 'Field Label',
		name: 'fieldName',
		type: 'string',
		default: '',
		displayOptions: {
			show: {
				resource: ['workspace'],
				operation: ['updateCustomField'],
			},
		},
		description: 'New display label (1-100 characters). The API regenerates the field key from it. Leave empty to keep the label.',
	},
	{
		displayName: 'Preset Value',
		name: 'fieldValue',
		type: 'string',
		default: '',
		displayOptions: {
			show: {
				resource: ['workspace'],
				operation: ['updateCustomField'],
			},
		},
		description: 'New preset value (max 500 characters); setting it makes the field preset. Leave empty to keep the value.',
	},
];
