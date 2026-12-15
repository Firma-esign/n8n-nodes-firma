import type { INodeProperties, INodePropertyOptions } from 'n8n-workflow';

import { webhookEventOptions, webhookEventsDescription } from '../../webhookEvents';

export const description: INodePropertyOptions = {
	name: 'Create',
	value: 'create',
	description: 'Create a new webhook subscription',
	action: 'Create a webhook',
	routing: {
		request: {
			method: 'POST',
			url: '/webhooks',
		},
	},
};

export const fields: INodeProperties[] = [
	{
		displayName: 'URL',
		name: 'url',
		type: 'string',
		required: true,
		default: '',
		displayOptions: {
			show: {
				resource: ['webhook'],
				operation: ['create'],
			},
		},
		description: 'HTTPS webhook URL (HTTP, localhost, and private IPs are rejected)',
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
		required: true,
		default: [],
		displayOptions: {
			show: {
				resource: ['webhook'],
				operation: ['create'],
			},
		},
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
		displayName: 'Additional Fields',
		name: 'additionalFields',
		type: 'collection',
		placeholder: 'Add Field',
		default: {},
		displayOptions: {
			show: {
				resource: ['webhook'],
				operation: ['create'],
			},
		},
		options: [
			{
				displayName: 'Description',
				name: 'description',
				type: 'string',
				default: '',
				description: 'Webhook description (max 500 characters)',
				routing: {
					send: {
						type: 'body',
						property: 'description',
					},
				},
			},
			{
				displayName: 'Workspace ID',
				name: 'workspaceId',
				type: 'string',
				default: '',
				description: 'Workspace the webhook belongs to. Leave empty for an account-wide webhook, which needs your account admin API key (the protected workspace key).',
				routing: {
					send: {
						type: 'body',
						property: 'workspace_id',
					},
				},
			},
			{
				displayName: 'Enabled',
				name: 'enabled',
				type: 'boolean',
				default: true,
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
