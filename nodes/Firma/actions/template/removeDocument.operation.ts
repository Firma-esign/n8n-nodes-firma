import type { INodeProperties, INodePropertyOptions } from 'n8n-workflow';

export const description: INodePropertyOptions = {
	name: 'Remove Document',
	value: 'removeDocument',
	description: 'Remove one document from a template (the last document cannot be removed)',
	action: 'Remove a template document',
	routing: {
		request: {
			method: 'DELETE',
			url: '=/templates/{{$parameter.templateId}}/documents/{{$parameter.setDocumentId}}',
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
				resource: ['template'],
				operation: ['removeDocument'],
			},
		},
		description:
			'The document to remove: a documents[].document_id value from Get, not an upload ID',
	},
];
