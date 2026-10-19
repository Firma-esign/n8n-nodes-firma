import type { INodeProperties, INodePropertyOptions } from 'n8n-workflow';

import { prepareDocumentUpload, uploadDocumentBytes } from './upload.helpers';

export const description: INodePropertyOptions = {
	name: 'Upload',
	value: 'upload',
	description:
		'Upload a PDF or DOCX file (up to 50 MB) and get a document ID to use in Uploaded Document IDs, Add Document or Update Document',
	action: 'Upload a document',
	routing: {
		request: {
			method: 'POST',
			url: '/documents',
		},
		send: {
			preSend: [prepareDocumentUpload],
		},
		output: {
			postReceive: [uploadDocumentBytes],
		},
	},
};

export const fields: INodeProperties[] = [
	{
		displayName: 'Binary Property',
		name: 'binaryProperty',
		type: 'string',
		required: true,
		default: 'data',
		displayOptions: {
			show: {
				resource: ['document'],
				operation: ['upload'],
			},
		},
		description:
			'Name of the binary property containing the PDF or DOCX file. The returned document ID expires after an hour and is consumed by the first operation that uses it. With Retry On Fail, each retry leaves an unused upload behind until it expires.',
	},
	{
		displayName: 'File Name',
		name: 'fileName',
		type: 'string',
		default: '',
		displayOptions: {
			show: {
				resource: ['document'],
				operation: ['upload'],
			},
		},
		description:
			'Name to record for the file. Defaults to the binary file name, else document.pdf or document.docx.',
	},
];
