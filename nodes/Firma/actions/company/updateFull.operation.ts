import type { INodeProperties, INodePropertyOptions } from 'n8n-workflow';

export const description: INodePropertyOptions = {
	name: 'Update (Full)',
	value: 'updateFull',
	description: 'Full update of company details (PUT): name, account owner, account owner email and website are all required',
	action: 'Full update company',
	routing: {
		request: {
			method: 'PUT',
			url: '/company',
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
				resource: ['company'],
				operation: ['updateFull'],
			},
		},
		description: 'Company name',
		routing: {
			send: {
				type: 'body',
				property: 'name',
			},
		},
	},
	{
		displayName: 'Account Owner',
		name: 'accountOwner',
		type: 'string',
		required: true,
		default: '',
		displayOptions: {
			show: {
				resource: ['company'],
				operation: ['updateFull'],
			},
		},
		description: 'Name of the account owner',
		routing: {
			send: {
				type: 'body',
				property: 'account_owner',
			},
		},
	},
	{
		displayName: 'Account Owner Email',
		name: 'accountOwnerEmail',
		type: 'string',
		placeholder: 'name@email.com',
		required: true,
		default: '',
		displayOptions: {
			show: {
				resource: ['company'],
				operation: ['updateFull'],
			},
		},
		description: 'Email address of the account owner',
		routing: {
			send: {
				type: 'body',
				property: 'account_owner_email',
			},
		},
	},
	{
		displayName: 'Website',
		name: 'website',
		type: 'string',
		required: true,
		default: '',
		displayOptions: {
			show: {
				resource: ['company'],
				operation: ['updateFull'],
			},
		},
		description: 'Company website URL',
		routing: {
			send: {
				type: 'body',
				property: 'website',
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
				resource: ['company'],
				operation: ['updateFull'],
			},
		},
		options: [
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
				description: 'Default language of the company',
				routing: {
					send: {
						type: 'body',
						property: 'language',
					},
				},
			},
		],
	},
];
