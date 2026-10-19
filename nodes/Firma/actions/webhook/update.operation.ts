import type { INodeProperties, INodePropertyOptions } from 'n8n-workflow';

import { webhookEventOptions, webhookEventsDescription } from '../../webhookEvents';

export const description: INodePropertyOptions = {
	name: 'Update',
	value: 'update',
	description: 'Update a webhook',
	action: 'Update a webhook',
	routing: {
		request: {
			method: 'PUT',
			url: '=/webhooks/{{$parameter.webhookId}}',
		},
	},
};

export const fields: INodeProperties[] = [
	{
		displayName: 'Webhook ID',
		name: 'webhookId',
		type: 'string',
		required: true,
		default: '',
		displayOptions: {
			show: {
				resource: ['webhook'],
				operation: ['update'],
			},
		},
	},
	{
		displayName: 'Update Fields',
		name: 'updateFields',
		type: 'collection',
		placeholder: 'Add Field',
		default: {},
		displayOptions: {
			show: {
				resource: ['webhook'],
				operation: ['update'],
			},
		},
		options: [
			{
				displayName: 'URL',
				name: 'url',
				type: 'string',
				default: '',
				description: 'HTTPS webhook URL',
				routing: {
					send: {
						type: 'body',
						property: 'url',
					},
				},
			},
			{
				displayName: 'Events',
				name: 'events',
				type: 'multiOptions',
				default: [],
				options: webhookEventOptions,
				description: `Which events to subscribe to. ${webhookEventsDescription}.`,
				routing: {
					send: {
						type: 'body',
						property: 'events',
					},
				},
			},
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
				displayName: 'Enabled',
				name: 'enabled',
				type: 'boolean',
				default: true,
				description: 'Whether the webhook is enabled. Setting to true resets consecutive failures.',
				routing: {
					send: {
						type: 'body',
						property: 'enabled',
					},
				},
			},
		],
	},
];
