import type { INodeProperties, INodePropertyOptions } from 'n8n-workflow';

import { buildDocumentUpdateBody } from '../document/documentSet.helpers';

export const description: INodePropertyOptions = {
	name: 'Update Document',
	value: 'updateDocument',
	description: 'Replace or rename one document of a signing request',
	action: 'Update a signing request document',
	routing: {
		request: {
			method: 'PATCH',
			url: '=/signing-requests/{{$parameter.signingRequestId}}/documents/{{$parameter.setDocumentId}}',
		},
		send: {
			preSend: [buildDocumentUpdateBody],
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
				operation: ['updateDocument'],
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
				operation: ['updateDocument'],
			},
		},
		description:
			'The document to replace or rename: a documents[].document_id value from Get, not an upload ID',
	},
	{
		displayName: 'Replacement Document ID',
		name: 'replacementDocumentId',
		type: 'string',
		default: '',
		displayOptions: {
			show: {
				resource: ['signingRequest'],
				operation: ['updateDocument'],
			},
		},
		description:
			'Document ID returned by Document > Upload: the replacement PDF (same page count, every page the same size within 1 pt). Set exactly one of this and Label. A sent, finished, cancelled or declined signing request answers 409 DOCUMENT_SET_LOCKED. A parent on the single-document path answers 404, and one whose multi-document editing is suspended answers 409 MULTI_DOCUMENT_READ_ONLY.',
	},
	{
		displayName: 'Label',
		name: 'label',
		type: 'string',
		default: '',
		displayOptions: {
			show: {
				resource: ['signingRequest'],
				operation: ['updateDocument'],
			},
		},
		description: 'New display name of the document (up to 200 characters). Set exactly one of this and Replacement Document ID.',
	},
];
