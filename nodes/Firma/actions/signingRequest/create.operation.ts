import type { INodeProperties, INodePropertyOptions } from 'n8n-workflow';

import { buildRequestBody } from '../../GenericFunctions';

export const description: INodePropertyOptions = {
	name: 'Create',
	value: 'create',
	description: 'Create a new signing request (draft, not sent)',
	action: 'Create a signing request',
	routing: {
		request: {
			method: 'POST',
			url: '/signing-requests',
		},
		send: {
			preSend: [buildRequestBody],
		},
	},
};

const documentSourceField: INodeProperties = {
	displayName: 'Document Source',
	name: 'documentSource',
	type: 'options',
	required: true,
	options: [
		{ name: 'Template', value: 'template' },
		{ name: 'Binary File', value: 'binary' },
		{ name: 'Existing Document ID', value: 'documentId' },
		{ name: 'Uploaded Document IDs', value: 'documentIds' },
	],
	default: 'template',
	displayOptions: {
		show: {
			resource: ['signingRequest'],
			operation: ['create', 'createAndSend'],
		},
	},
	description: 'How to provide the document (exactly one source required)',
};

const templateIdField: INodeProperties = {
	displayName: 'Template ID',
	name: 'templateId',
	type: 'string',
	required: true,
	default: '',
	displayOptions: {
		show: {
			resource: ['signingRequest'],
			operation: ['create', 'createAndSend'],
			documentSource: ['template'],
		},
	},
	description: 'The ID of the template to use',
	routing: {
		send: {
			type: 'body',
			property: 'template_id',
		},
	},
};

const documentIdField: INodeProperties = {
	displayName: 'Document ID',
	name: 'documentId',
	type: 'string',
	required: true,
	default: '',
	displayOptions: {
		show: {
			resource: ['signingRequest'],
			operation: ['create', 'createAndSend'],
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
};

const binaryPropertyField: INodeProperties = {
	displayName: 'Binary Property',
	name: 'binaryProperty',
	type: 'string',
	required: true,
	default: 'data',
	displayOptions: {
		show: {
			resource: ['signingRequest'],
			operation: ['create', 'createAndSend'],
			documentSource: ['binary'],
		},
	},
	description:
		'Name of the binary property containing the PDF or DOCX file to upload as base64. A request body over 6 MB answers 413: upload larger files with Document > Upload and use an upload ID instead.',
};

const documentIdsField: INodeProperties = {
	displayName: 'Uploaded Document IDs',
	name: 'documentIds',
	type: 'string',
	required: true,
	default: '',
	placeholder: 'e.g. 3f1c..., 9a2b...',
	displayOptions: {
		show: {
			resource: ['signingRequest'],
			operation: ['create', 'createAndSend'],
			documentSource: ['documentIds'],
		},
	},
	description:
		'Comma-separated upload IDs from Document > Upload, 1 to 20, in document order. Each upload ID is used up by the create that uses it. More than one ID answers 409 MULTI_DOCUMENT_READ_ONLY for a company not on the multi-document path or while multi-document editing is suspended.',
};

const withoutTemplateSealsField: INodeProperties = {
	displayName: 'Create Without Template Seals',
	name: 'withoutTemplateSeals',
	type: 'boolean',
	default: false,
	displayOptions: {
		show: {
			resource: ['signingRequest'],
			operation: ['create', 'createAndSend'],
			documentSource: ['template'],
		},
	},
	description:
		"Whether to create the request without the template's organization seals (sends an empty seal participant list). Since API 01.39.01 a create from a template inherits the template's seals. Cannot be combined with Seal Participants.",
};

const sealParticipantsField: INodeProperties = {
	displayName: 'Seal Participants',
	name: 'sealParticipants',
	type: 'fixedCollection',
	typeOptions: {
		multipleValues: true,
	},
	default: {},
	displayOptions: {
		show: {
			resource: ['signingRequest'],
			operation: ['create', 'createAndSend'],
		},
	},
	placeholder: 'Add Seal Participant',
	description:
		"Organization seals to apply. On a create from a template, a list REPLACES the template's seals and their seal-owned fields. Seal participants share one signing order sequence with the recipients.",
	options: [
		{
			name: 'sealParticipantValues',
			displayName: 'Seal Participant',
			values: [
				{
					displayName: 'Order',
					name: 'order',
					type: 'number',
					required: true,
					default: 1,
					typeOptions: {
						minValue: 1,
					},
					description: 'Position in the signing sequence shared with the recipients',
				},
				{
					displayName: 'Seal ID',
					name: 'seal_id',
					type: 'string',
					default: '',
					description:
						'ID of the organization seal to apply. Leave empty to use the default seal of the workspace or, when it has none, of the company.',
				},
				{
					displayName: 'Temporary ID',
					name: 'temp_id',
					type: 'string',
					required: true,
					default: '',
					description: 'Temporary ID of this seal participant, unique within the list',
				},
			],
		},
	],
};

const recipientsField: INodeProperties = {
	displayName: 'Recipients',
	name: 'recipients',
	type: 'fixedCollection',
	typeOptions: {
		multipleValues: true,
	},
	default: {},
	displayOptions: {
		show: {
			resource: ['signingRequest'],
			operation: ['create', 'createAndSend'],
		},
	},
	placeholder: 'Add Recipient',
	options: [
		{
			name: 'recipientValues',
			displayName: 'Recipient',
			values: [
				{
					displayName: 'Company',
					name: 'company',
					type: 'string',
					default: '',
					description: 'Company name (the API field is "company", not "company_name")',
				},
				{
					displayName: 'Designation',
					name: 'designation',
					type: 'options',
					options: [
						{
							name: 'Signer',
							value: 'signer',
						},
						{
							name: 'Approver',
							value: 'approver',
						},
						{
							name: 'CC',
							value: 'cc',
						},
					],
					default: 'signer',
				},
				{
					displayName: 'Email',
					name: 'email',
					type: 'string',
					placeholder: 'name@email.com',
					required: true,
					default: '',
				},
				{
					displayName: 'First Name',
					name: 'first_name',
					type: 'string',
					required: true,
					default: '',
				},
				{
					displayName: 'Last Name',
					name: 'last_name',
					type: 'string',
					default: '',
					description: 'Required when using document source, optional with template',
				},
				{
					displayName: 'Order',
					name: 'order',
					type: 'number',
					default: 0,
					description: 'Signing order (0 = auto-assigned)',
				},
				{
					displayName: 'Phone Number',
					name: 'phone_number',
					type: 'string',
					default: '',
				},
				{
					displayName: 'Title',
					name: 'title',
					type: 'string',
					default: '',
				},
			],
		},
	],
};

const settingsField: INodeProperties = {
	displayName: 'Settings',
	name: 'settings',
	type: 'collection',
	placeholder: 'Add Setting',
	default: {},
	displayOptions: {
		show: {
			resource: ['signingRequest'],
			operation: ['create', 'createAndSend'],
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
			description: 'Whether to attach the signed PDF to the completion email',
		},
		{
			displayName: 'Disable Guided Navigation',
			name: 'disable_guided_navigation',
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
			displayName: 'Send Cancellation Email',
			name: 'send_cancellation_email',
			type: 'boolean',
			default: true,
		},
		{
			displayName: 'Send Expiration Email',
			name: 'send_expiration_email',
			type: 'boolean',
			default: true,
		},
		{
			displayName: 'Send Finish Email',
			name: 'send_finish_email',
			type: 'boolean',
			default: true,
		},
		{
			displayName: 'Send Signing Email',
			name: 'send_signing_email',
			type: 'boolean',
			default: true,
		},
		{
			displayName: 'Show QR Code',
			name: 'show_qr_code',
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
		{
			displayName: 'Use Signing Order',
			name: 'use_signing_order',
			type: 'boolean',
			default: false,
		},
	],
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
				resource: ['signingRequest'],
				operation: ['create'],
			},
		},
		description: 'Name of the signing request (1-255 characters)',
		routing: {
			send: {
				type: 'body',
				property: 'name',
			},
		},
	},
	documentSourceField,
	templateIdField,
	documentIdField,
	documentIdsField,
	binaryPropertyField,
	recipientsField,
	sealParticipantsField,
	withoutTemplateSealsField,
	{
		displayName: 'Additional Fields',
		name: 'additionalFields',
		type: 'collection',
		placeholder: 'Add Field',
		default: {},
		displayOptions: {
			show: {
				resource: ['signingRequest'],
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
				description: 'Hours until the signing request expires (0 = company default)',
				routing: {
					send: {
						type: 'body',
						property: 'expiration_hours',
					},
				},
			},
			{
				displayName: 'Language',
				name: 'language',
				type: 'options',
				options: [
					{ name: 'Catalan', value: 'ca' },
					{ name: 'Czech', value: 'cs' },
					{ name: 'Dutch', value: 'nl' },
					{ name: 'English', value: 'en' },
					{ name: 'French', value: 'fr' },
					{ name: 'German', value: 'de' },
					{ name: 'Greek', value: 'el' },
					{ name: 'Italian', value: 'it' },
					{ name: 'Norwegian Bokmal', value: 'nb' },
					{ name: 'Polish', value: 'pl' },
					{ name: 'Portuguese', value: 'pt' },
					{ name: 'Romanian', value: 'ro' },
					{ name: 'Russian', value: 'ru' },
					{ name: 'Spanish', value: 'es' },
					{ name: 'Swedish', value: 'sv' },
				],
				default: 'en',
				routing: {
					send: {
						type: 'body',
						property: 'language',
					},
				},
			},
		],
	},
	settingsField,
];

export {
	recipientsField,
	settingsField,
	documentSourceField,
	templateIdField,
	documentIdField,
	documentIdsField,
	binaryPropertyField,
	sealParticipantsField,
	withoutTemplateSealsField,
};
