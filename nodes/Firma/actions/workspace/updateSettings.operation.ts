import type { INodeProperties, INodePropertyOptions } from 'n8n-workflow';

export const description: INodePropertyOptions = {
	name: 'Update Settings',
	value: 'updateSettings',
	description: 'Update workspace settings (PATCH semantics despite PUT verb)',
	action: 'Update workspace settings',
	routing: {
		request: {
			method: 'PUT',
			url: '=/workspace/{{$parameter.workspaceId}}/settings',
		},
	},
};

export const fields: INodeProperties[] = [
	{
		displayName: 'Workspace ID',
		name: 'workspaceId',
		type: 'string',
		required: true,
		default: '',
		displayOptions: {
			show: {
				resource: ['workspace'],
				operation: ['updateSettings'],
			},
		},
	},
	{
		displayName: 'Settings',
		name: 'settings',
		type: 'collection',
		placeholder: 'Add Setting',
		default: {},
		displayOptions: {
			show: {
				resource: ['workspace'],
				operation: ['updateSettings'],
			},
		},
		options: [
			{
				displayName: 'Allow Decline',
				name: 'allowDecline',
				type: 'boolean',
				default: true,
				description: 'Whether signers see the Decline button',
				routing: {
					send: {
						type: 'body',
						property: 'allow_decline',
					},
				},
			},
			{
				displayName: 'Allow Pre-Signing Download',
				name: 'allowPresigningDownload',
				type: 'boolean',
				default: false,
				routing: {
					send: {
						type: 'body',
						property: 'allow_presigning_download',
					},
				},
			},
			{
				displayName: 'Disable Guided Navigation',
				name: 'disableGuidedNavigation',
				type: 'boolean',
				default: false,
				routing: {
					send: {
						type: 'body',
						property: 'disable_guided_navigation',
					},
				},
			},
			{
				displayName: 'Language',
				name: 'language',
				type: 'string',
				default: '',
				description: 'Workspace language code for emails. One of: ca, cs, de, el, en, es, fr, it, nb, nl, pl, pt, ro, ru, sv.',
				routing: {
					send: {
						type: 'body',
						property: 'language',
					},
				},
			},
			{
				displayName: 'Require OTP Verification',
				name: 'requireOtpVerification',
				type: 'boolean',
				default: false,
				routing: {
					send: {
						type: 'body',
						property: 'require_otp_verification',
					},
				},
			},
			{
				displayName: 'Require Terms Acceptance',
				name: 'requireTermsAcceptance',
				type: 'boolean',
				default: false,
				routing: {
					send: {
						type: 'body',
						property: 'require_terms_acceptance',
					},
				},
			},
			{
				displayName: 'Show Credit Cost in Editor',
				name: 'showCreditCostInEditor',
				type: 'boolean',
				default: false,
				routing: {
					send: {
						type: 'body',
						property: 'show_credit_cost_in_editor',
					},
				},
			},
			{
				displayName: 'Show Partial Watermark',
				name: 'showPartialWatermark',
				type: 'boolean',
				default: false,
				routing: {
					send: {
						type: 'body',
						property: 'show_partial_watermark',
					},
				},
			},
			{
				displayName: 'Show QR Code',
				name: 'showQrCode',
				type: 'boolean',
				default: false,
				routing: {
					send: {
						type: 'body',
						property: 'show_qr_code',
					},
				},
			},
			{
				displayName: 'Show Save for Later',
				name: 'showSaveForLater',
				type: 'boolean',
				default: true,
				description: 'Whether signers see the Save & Finish Later button',
				routing: {
					send: {
						type: 'body',
						property: 'show_save_for_later',
					},
				},
			},
			{
				displayName: 'Show Signature Frame',
				name: 'showSignatureFrame',
				type: 'boolean',
				default: false,
				routing: {
					send: {
						type: 'body',
						property: 'show_signature_frame',
					},
				},
			},
			{
				displayName: 'Signing Request Email Body',
				name: 'signingRequestEmailBody',
				type: 'string',
				default: '',
				routing: {
					send: {
						type: 'body',
						property: 'signing_request_email_body',
					},
				},
			},
			{
				displayName: 'Signing Request Email Header',
				name: 'signingRequestEmailHeader',
				type: 'string',
				default: '',
				routing: {
					send: {
						type: 'body',
						property: 'signing_request_email_header',
					},
				},
			},
			{
				displayName: 'Team Email',
				name: 'teamEmail',
				type: 'string',
				default: '',
				routing: {
					send: {
						type: 'body',
						property: 'team_email',
					},
				},
			},
			{
				displayName: 'Timezone',
				name: 'timezone',
				type: 'string',
				default: '',
				routing: {
					send: {
						type: 'body',
						property: 'timezone',
					},
				},
			},
		],
	},
];
