import type { INodeProperties, INodePropertyOptions } from 'n8n-workflow';

export const description: INodePropertyOptions = {
	name: 'Remove Document',
	value: 'removeDocument',
	description: 'Remove one document from a signing request (the last document cannot be removed)',
	action: 'Remove a signing request document',
	routing: {
		request: {
			method: 'DELETE',
			url: '=/signing-requests/{{$parameter.signingRequestId}}/documents/{{$parameter.setDocumentId}}',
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
				operation: ['removeDocument'],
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
				operation: ['removeDocument'],
			},
		},
		description:
			'The document to remove: a documents[].document_id value from Get, not an upload ID',
	},
];
