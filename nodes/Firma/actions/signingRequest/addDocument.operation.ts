import type { INodeProperties, INodePropertyOptions } from 'n8n-workflow';

export const description: INodePropertyOptions = {
	name: 'Add Document',
	value: 'addDocument',
	description: 'Add an uploaded PDF to the signing request\'s document set',
	action: 'Add a document to a signing request',
	routing: {
		request: {
			method: 'POST',
			url: '=/signing-requests/{{$parameter.signingRequestId}}/documents',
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
				operation: ['addDocument'],
			},
		},
	},
	{
		displayName: 'Uploaded Document ID',
		name: 'uploadedDocumentId',
		type: 'string',
		required: true,
		default: '',
		displayOptions: {
			show: {
				resource: ['signingRequest'],
				operation: ['addDocument'],
			},
		},
		description:
			'The document ID returned by Document > Upload (a PDF). It is consumed once the document is added. At most 20 documents and 100 MB per signing request. A sent, finished, cancelled or declined signing request answers 409 DOCUMENT_SET_LOCKED. A parent on the single-document path answers 404, and one whose multi-document editing is suspended answers 409 MULTI_DOCUMENT_READ_ONLY.',
		routing: {
			send: {
				type: 'body',
				property: 'document_id',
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
				operation: ['addDocument'],
			},
		},
		options: [
			{
				displayName: 'Label',
				name: 'label',
				type: 'string',
				default: '',
				description: 'Display name of the document (up to 200 characters)',
				routing: {
					send: {
						type: 'body',
						property: 'label',
					},
				},
			},
			{
				displayName: 'Original Filename',
				name: 'originalFilename',
				type: 'string',
				default: '',
				description: 'File name to record for the document (up to 255 characters)',
				routing: {
					send: {
						type: 'body',
						property: 'original_filename',
					},
				},
			},
			{
				displayName: 'Position',
				name: 'position',
				type: 'number',
				default: 1,
				typeOptions: {
					minValue: 1,
				},
				description:
					'1-based position of the new document, at most the current count + 1. Documents at that position and after it move up by one. Without it the document is added last.',
				routing: {
					send: {
						type: 'body',
						property: 'position',
					},
				},
			},
		],
	},
];
