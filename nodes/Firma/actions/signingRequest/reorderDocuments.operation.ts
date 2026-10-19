import type { INodeProperties, INodePropertyOptions } from 'n8n-workflow';

export const description: INodePropertyOptions = {
	name: 'Reorder Documents',
	value: 'reorderDocuments',
	description: 'Set the order of the signing request\'s documents',
	action: 'Reorder signing request documents',
	routing: {
		request: {
			method: 'PUT',
			url: '=/signing-requests/{{$parameter.signingRequestId}}/documents/order',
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
				resource: ['signingRequest'],
				operation: ['reorderDocuments'],
			},
		},
		description:
			'Comma-separated documents[].document_id values (from Get) in the new order. Every document of the signing request must be named exactly once (a missing or repeated ID answers 400 INVALID_DOCUMENT_ORDER). A sent, finished, cancelled or declined signing request answers 409 DOCUMENT_SET_LOCKED. A parent on the single-document path answers 404, and one whose multi-document editing is suspended answers 409 MULTI_DOCUMENT_READ_ONLY.',
		routing: {
			send: {
				type: 'body',
				property: 'document_ids',
				value: '={{$value.split(",").map((id) => id.trim()).filter((id) => id)}}',
			},
		},
	},
];
