import type { INodeProperties, INodePropertyOptions } from 'n8n-workflow';

export const description: INodePropertyOptions = {
	name: 'Update (Partial)',
	value: 'updatePartial',
	description: 'Partially update company details (PATCH)',
	action: 'Partial update company',
	routing: {
		request: {
			method: 'PATCH',
			url: '/company',
		},
	},
};

export const fields: INodeProperties[] = [
	{
		displayName: 'Update Fields',
		name: 'updateFields',
		type: 'collection',
		placeholder: 'Add Field',
		default: {},
		displayOptions: {
			show: {
				resource: ['company'],
				operation: ['updatePartial'],
			},
		},
		options: [
			{
				displayName: 'Account Owner',
				name: 'accountOwner',
				type: 'string',
				default: '',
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
				default: '',
				description: 'Email address of the account owner',
				routing: {
					send: {
						type: 'body',
						property: 'account_owner_email',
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
				description: 'Default language of the company',
				routing: {
					send: {
						type: 'body',
						property: 'language',
					},
				},
			},
			{
				displayName: 'Name',
				name: 'name',
				type: 'string',
				default: '',
				routing: {
					send: {
						type: 'body',
						property: 'name',
					},
				},
			},
			{
				displayName: 'Website',
				name: 'website',
				type: 'string',
				default: '',
				description: 'Company website URL',
				routing: {
					send: {
						type: 'body',
						property: 'website',
					},
				},
			},
		],
	},
];
