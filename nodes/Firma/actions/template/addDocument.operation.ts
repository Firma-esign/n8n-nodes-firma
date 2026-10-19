import type { INodeProperties, INodePropertyOptions } from 'n8n-workflow';

export const description: INodePropertyOptions = {
	name: 'Add Document',
	value: 'addDocument',
	description: 'Add an uploaded PDF to the template\'s document set',
	action: 'Add a document to a template',
	routing: {
		request: {
			method: 'POST',
			url: '=/templates/{{$parameter.templateId}}/documents',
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
				resource: ['template'],
				operation: ['addDocument'],
			},
		},
		description:
			'The document ID returned by Document > Upload (a PDF). It is consumed once the document is added. At most 20 documents and 100 MB per template. A parent on the single-document path answers 404, and one whose multi-document editing is suspended answers 409 MULTI_DOCUMENT_READ_ONLY.',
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
				resource: ['template'],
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
