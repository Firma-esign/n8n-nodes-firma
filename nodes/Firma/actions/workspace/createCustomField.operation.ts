import type {
	IDataObject,
	IExecuteSingleFunctions,
	IHttpRequestOptions,
	INodeProperties,
	INodePropertyOptions,
} from 'n8n-workflow';

/**
 * preSend for the workspace custom field Create and Update operations. Sends only what is set:
 * - field_label: the Field Label (fieldName)
 * - preset_value with is_preset true: the Preset Value (fieldValue); the API ignores preset_value without is_preset
 */
export async function buildCustomFieldBody(
	this: IExecuteSingleFunctions,
	requestOptions: IHttpRequestOptions,
): Promise<IHttpRequestOptions> {
	const body = (requestOptions.body ?? {}) as IDataObject;

	const fieldLabel = this.getNodeParameter('fieldName', '') as string;
	if (fieldLabel !== '') {
		body.field_label = fieldLabel;
	}

	const presetValue = this.getNodeParameter('fieldValue', '') as string;
	if (presetValue !== '') {
		body.preset_value = presetValue;
		body.is_preset = true;
	}

	requestOptions.body = body;
	return requestOptions;
}

export const description: INodePropertyOptions = {
	name: 'Create Custom Field',
	value: 'createCustomField',
	description: 'Create a custom field in a workspace',
	action: 'Create workspace custom field',
	routing: {
		request: {
			method: 'POST',
			url: '=/workspace/{{$parameter.workspaceId}}/custom-fields',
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
				resource: ['workspace'],
				operation: ['createCustomField'],
			},
		},
		description: 'Display label of the custom field (1-100 characters)',
	},
	{
		displayName: 'Preset Value',
		name: 'fieldValue',
		type: 'string',
		default: '',
		displayOptions: {
			show: {
				resource: ['workspace'],
				operation: ['createCustomField'],
			},
		},
		description: 'Value the field is preset to for every user (max 500 characters). Leave empty for a field without a preset value.',
	},
	{
		displayName: 'Additional Fields',
		name: 'additionalFields',
		type: 'collection',
		placeholder: 'Add Field',
		default: {},
		displayOptions: {
			show: {
				resource: ['workspace'],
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
