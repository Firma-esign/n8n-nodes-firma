import type { INodeProperties, INodePropertyOptions } from 'n8n-workflow';

export const description: INodePropertyOptions = {
	name: 'Download Document',
	value: 'downloadDocument',
	description: 'Get a signed URL (valid 1 hour) to download one document of a signing request',
	action: 'Download a signing request document',
	routing: {
		request: {
			method: 'GET',
			url: '=/signing-requests/{{$parameter.signingRequestId}}/documents/{{$parameter.setDocumentId}}/download',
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
				operation: ['downloadDocument'],
			},
		},
	},
	{
		displayName: 'Document ID',
		name: 'setDocumentId',
		type: 'string',
		required: true,
		default: '',
		displayOptions: {
			show: {
				resource: ['signingRequest'],
				operation: ['downloadDocument'],
			},
		},
		description:
			'The document to download: a documents[].document_id value from Get, not an upload ID',
	},
	{
		displayName: 'File',
		name: 'downloadType',
		type: 'options',
		options: [
			{
				name: 'Original',
				value: 'original',
				description: 'The document as uploaded',
			},
			{
				name: 'Sealed Document',
				value: 'document',
				description: 'The individually sealed document, available once the certificate is bound',
			},
		],
		default: 'original',
		displayOptions: {
			show: {
				resource: ['signingRequest'],
				operation: ['downloadDocument'],
			},
		},
		description:
			'Which file to download. Returns a signed URL, not binary data. A parent on the single-document path answers 404.',
		routing: {
			send: {
				type: 'query',
				property: 'type',
			},
		},
	},
];
