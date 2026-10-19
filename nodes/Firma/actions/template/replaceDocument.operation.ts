import type { INodeProperties, INodePropertyOptions } from 'n8n-workflow';

import { buildRequestBody } from '../../GenericFunctions';

export const description: INodePropertyOptions = {
	name: 'Replace Document',
	value: 'replaceDocument',
	description: 'Replace the document of a template',
	action: 'Replace template document',
	routing: {
		request: {
			method: 'POST',
			url: '=/templates/{{$parameter.templateId}}/replace-document',
		},
		send: {
			preSend: [buildRequestBody],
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
				operation: ['replaceDocument'],
			},
		},
	},
	{
		displayName: 'Document Source',
		name: 'documentSource',
		type: 'options',
		required: true,
		options: [
			{ name: 'Binary File', value: 'binary' },
			{ name: 'Uploaded Document ID', value: 'documentId' },
		],
		default: 'binary',
		displayOptions: {
			show: {
				resource: ['template'],
				operation: ['replaceDocument'],
			},
		},
		description: 'How to provide the replacement document',
	},
	{
		displayName: 'Binary Property',
		name: 'binaryProperty',
		type: 'string',
		required: true,
		default: 'data',
		displayOptions: {
			show: {
				resource: ['template'],
				operation: ['replaceDocument'],
				documentSource: ['binary'],
			},
		},
		description:
			'Name of the binary property containing the PDF or DOCX file to upload as base64. A request body over 6 MB answers 413: upload larger files with Document > Upload and use an upload ID instead.',
	},
	{
		displayName: 'Document ID',
		name: 'documentId',
		type: 'string',
		required: true,
		default: '',
		displayOptions: {
			show: {
				resource: ['template'],
				operation: ['replaceDocument'],
				documentSource: ['documentId'],
			},
		},
		description: 'The upload ID returned by Document > Upload (an upload ID is used up by the request that uses it)',
		routing: {
			send: {
				type: 'body',
				property: 'document_id',
			},
		},
	},
];
