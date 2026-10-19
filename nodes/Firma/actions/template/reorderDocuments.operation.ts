import type { INodeProperties, INodePropertyOptions } from 'n8n-workflow';

export const description: INodePropertyOptions = {
	name: 'Reorder Documents',
	value: 'reorderDocuments',
	description: 'Set the order of the template\'s documents',
	action: 'Reorder template documents',
	routing: {
		request: {
			method: 'PUT',
			url: '=/templates/{{$parameter.templateId}}/documents/order',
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
				operation: ['reorderDocuments'],
			},
		},
	},
	{
		displayName: 'Document IDs',
		name: 'setDocumentIds',
		type: 'string',
		required: true,
		default: '',
		placeholder: 'e.g. 3f0c2a1e-..., 9a71b0d4-...',
		displayOptions: {
			show: {
				resource: ['template'],
				operation: ['reorderDocuments'],
			},
		},
		description:
			'Comma-separated documents[].document_id values (from Get) in the new order. Every document of the template must be named exactly once (a missing or repeated ID answers 400 INVALID_DOCUMENT_ORDER). A parent on the single-document path answers 404, and one whose multi-document editing is suspended answers 409 MULTI_DOCUMENT_READ_ONLY.',
		routing: {
			send: {
				type: 'body',
				property: 'document_ids',
				value: '={{$value.split(",").map((id) => id.trim()).filter((id) => id)}}',
			},
		},
	},
];
