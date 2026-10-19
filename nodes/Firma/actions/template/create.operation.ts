import type { INodeProperties, INodePropertyOptions } from 'n8n-workflow';

import { buildRequestBody } from '../../GenericFunctions';

export const description: INodePropertyOptions = {
	name: 'Create',
	value: 'create',
	description: 'Create a new template',
	action: 'Create a template',
	routing: {
		request: {
			method: 'POST',
			url: '/templates',
		},
		send: {
			preSend: [buildRequestBody],
		},
	},
};

export const fields: INodeProperties[] = [
	{
		displayName: 'Name',
		name: 'name',
		type: 'string',
		required: true,
		default: '',
		displayOptions: {
			show: {
				resource: ['template'],
				operation: ['create'],
			},
		},
		description: 'Name of the template (1-255 characters)',
		routing: {
			send: {
				type: 'body',
				property: 'name',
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
			{ name: 'Uploaded Document IDs', value: 'documentIds' },
		],
		default: 'binary',
		displayOptions: {
			show: {
				resource: ['template'],
				operation: ['create'],
			},
		},
		description: 'How to provide the template document (exactly one source)',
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
				operation: ['create'],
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
				operation: ['create'],
				documentSource: ['documentId'],
			},
		},
		description: 'The upload ID returned by Document > Upload (an upload ID is used up by the create that uses it)',
		routing: {
			send: {
				type: 'body',
				property: 'document_id',
			},
		},
	},
	{
		displayName: 'Uploaded Document IDs',
		name: 'documentIds',
		type: 'string',
		required: true,
		default: '',
		placeholder: 'e.g. 3f1c..., 9a2b...',
		displayOptions: {
			show: {
				resource: ['template'],
				operation: ['create'],
				documentSource: ['documentIds'],
			},
		},
		description:
			'Comma-separated upload IDs from Document > Upload, 1 to 20, in document order. Each upload ID is used up by the create that uses it. More than one ID answers 409 MULTI_DOCUMENT_READ_ONLY for a company not on the multi-document path or while multi-document editing is suspended.',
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
				operation: ['create'],
			},
		},
		options: [
			{
				displayName: 'Description',
				name: 'description',
				type: 'string',
				default: '',
				routing: {
					send: {
						type: 'body',
						property: 'description',
					},
				},
			},
			{
				displayName: 'Expiration Hours',
				name: 'expirationHours',
				type: 'number',
				default: 0,
				description: 'Hours until signing requests created from this template expire',
				routing: {
					send: {
						type: 'body',
						property: 'expiration_hours',
					},
				},
			},
		],
	},
	{
		displayName: 'Settings',
		name: 'settings',
		type: 'collection',
		placeholder: 'Add Setting',
		default: {},
		displayOptions: {
			show: {
				resource: ['template'],
				operation: ['create'],
			},
		},
		options: [
			{
				displayName: 'Allow Decline',
				name: 'allow_decline',
				type: 'boolean',
				default: true,
				description: 'Whether recipients can decline to sign',
			},
			{
				displayName: 'Allow Download',
				name: 'allow_download',
				type: 'boolean',
				default: false,
			},
			{
				displayName: 'Allow Pre-Signing Download',
				name: 'allow_presigning_download',
				type: 'boolean',
				default: false,
			},
			{
				displayName: 'Attach PDF on Finish',
				name: 'attach_pdf_on_finish',
				type: 'boolean',
				default: false,
			},
			{
				displayName: 'Hand Drawn Only',
				name: 'hand_drawn_only',
				type: 'boolean',
				default: false,
			},
			{
				displayName: 'Require OTP Verification',
				name: 'require_otp_verification',
				type: 'boolean',
				default: false,
			},
			{
				displayName: 'Show Save for Later',
				name: 'show_save_for_later',
				type: 'boolean',
				default: true,
				description: 'Whether the signing page shows the Save & Finish Later button',
			},
		],
	},
];
