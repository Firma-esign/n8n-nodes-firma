import type {
	IDataObject,
	IHookFunctions,
	IWebhookFunctions,
	INodeType,
	INodeTypeDescription,
	IWebhookResponseData,
	JsonObject,
} from 'n8n-workflow';
import { NodeApiError, NodeConnectionTypes } from 'n8n-workflow';
import { createHmac, timingSafeEqual } from 'crypto';

import { webhookEventOptions, webhookEventsDescription } from './webhookEvents';

const PRODUCTION_BASE_URL = 'https://api.firma.dev/functions/v1/signing-request-api';

function getBaseUrl(credentials: { environment: string; customBaseUrl?: string }): string {
	return credentials.environment === 'custom' && credentials.customBaseUrl
		? credentials.customBaseUrl
		: PRODUCTION_BASE_URL;
}

function isProtectedKeyRequired(error: unknown): boolean {
	type ErrorResponse = { status?: number; data?: unknown; body?: unknown };
	const requestError = error as {
		httpCode?: string | number;
		statusCode?: number;
		context?: { data?: unknown };
		cause?: { response?: ErrorResponse };
		response?: ErrorResponse;
		body?: unknown;
	} | null | undefined;
	// n8n stores parsed response bodies in context.data. Other errors may expose cause, response, or body.
	const response = requestError?.cause?.response ?? requestError?.response;
	const status = requestError?.httpCode ?? requestError?.statusCode ?? response?.status;
	if (status !== '403' && status !== 403) return false;

	let body = requestError?.context?.data ?? response?.data ?? response?.body ?? requestError?.body;
	if (typeof body === 'string') {
		try {
			body = JSON.parse(body) as unknown;
		} catch {
			return false;
		}
	}
	return (body as { code?: unknown } | null | undefined)?.code === 'PROTECTED_KEY_REQUIRED';
}

export class FirmaTrigger implements INodeType {
	description: INodeTypeDescription = {
		displayName: 'Firma Trigger',
		name: 'firmaTrigger',
		icon: { light: 'file:firma.svg', dark: 'file:firma.dark.svg' },
		group: ['trigger'],
		version: 1,
		subtitle: '={{$parameter["events"].join(", ")}}',
		description: 'Starts a workflow when a Firma event occurs',
		defaults: {
			name: 'Firma Trigger',
		},
		inputs: [],
		outputs: [NodeConnectionTypes.Main],
		credentials: [
			{
				name: 'firmaApi',
				required: true,
			},
		],
		webhooks: [
			{
				name: 'default',
				httpMethod: 'POST',
				responseMode: 'onReceived',
				path: 'webhook',
			},
		],
		properties: [
			{
				displayName: 'Workspace ID',
				name: 'workspaceId',
				type: 'string',
				default: '',
				description: 'Workspace the webhook belongs to. Leave empty only when the credential uses your account admin API key (the protected workspace key): the webhook is then account-wide. Other keys must fill this in.',
			},
			{
				displayName: 'Events',
				name: 'events',
				type: 'multiOptions',
				required: true,
				default: [],
				options: webhookEventOptions,
				description: `Which events to listen for. ${webhookEventsDescription}.`,
			},
		],
	};

	webhookMethods = {
		default: {
			async checkExists(this: IHookFunctions): Promise<boolean> {
				const webhookData = this.getWorkflowStaticData('node');
				const { webhookId } = webhookData;
				if (!webhookId) return false;

				const credentials = await this.getCredentials('firmaApi');
				const baseUrl = getBaseUrl(credentials as { environment: string; customBaseUrl?: string });

				try {
					await this.helpers.httpRequestWithAuthentication.call(this, 'firmaApi', {
						method: 'GET',
						url: `${baseUrl}/webhooks/${webhookId}`,
						json: true,
					});
					return true;
				} catch (error) {
					if (isProtectedKeyRequired(error)) {
						throw new NodeApiError(this.getNode(), {}, {
							httpCode: '403',
							message: `Firma.dev webhook ${webhookId} is account-wide: only your account admin API key can manage it. Ask an account admin to delete it in Firma.dev, or activate and then deactivate this workflow once with that key; then fill in Workspace ID and activate again.`,
							description: `Webhook ${webhookId} was created without a Workspace ID. Ask an account admin to delete it in Firma.dev, or activate this workflow once with your account admin API key and then deactivate it. Then fill in Workspace ID and activate again.`,
						});
					}
					const statusCode = String((error as { httpCode?: string | number }).httpCode);
					if (statusCode === '404') {
						this.logger.warn(`Firma.dev webhook ${webhookId} was not found; a new webhook will be created. If you switched this trigger to another Firma.dev account, delete webhook ${webhookId} in the previous account so it stops sending events here.`);
						delete webhookData.webhookId;
						return false;
					}
					throw new NodeApiError(this.getNode(), error as JsonObject);
				}
			},

			async create(this: IHookFunctions): Promise<boolean> {
				const webhookUrl = this.getNodeWebhookUrl('default');
				const events = this.getNodeParameter('events') as string[];
				const workspaceId = this.getNodeParameter('workspaceId') as string;
				const credentials = await this.getCredentials('firmaApi');
				const baseUrl = getBaseUrl(credentials as { environment: string; customBaseUrl?: string });
				const webhookData = this.getWorkflowStaticData('node');

				// Orphan recovery: check if a webhook with this URL already exists. The list returns only
				// company-level webhooks unless workspace_id is given; the url filter is a partial match.
				const lookupQuery: IDataObject = { page_size: 200, url: webhookUrl };
				if (workspaceId) {
					lookupQuery.workspace_id = workspaceId;
				}

				try {
					const existing = await this.helpers.httpRequestWithAuthentication.call(
						this,
						'firmaApi',
						{
							method: 'GET',
							url: `${baseUrl}/webhooks`,
							qs: lookupQuery,
							json: true,
						},
					) as { results?: Array<{ id: string; url: string }> };

					const orphan = existing.results?.find(
						(w) => w.url === webhookUrl,
					);

					if (orphan) {
						webhookData.webhookId = orphan.id;
						// Update the orphan with current events
						await this.helpers.httpRequestWithAuthentication.call(
							this,
							'firmaApi',
							{
								method: 'PUT',
								url: `${baseUrl}/webhooks/${orphan.id}`,
								body: { events, enabled: true },
								json: true,
							},
						);
						return true;
					}
				} catch (error) {
					this.logger.warn(`Orphan webhook lookup failed, creating new: ${(error as Error).message}`);
				}

				const body: Record<string, unknown> = {
					url: webhookUrl,
					events,
					enabled: true,
					description: `n8n-managed: ${this.getWorkflow().name}`,
				};

				if (workspaceId) {
					body.workspace_id = workspaceId;
				}

				let response: { id: string };
				try {
					response = await this.helpers.httpRequestWithAuthentication.call(
						this,
						'firmaApi',
						{
							method: 'POST',
							url: `${baseUrl}/webhooks`,
							body,
							json: true,
						},
					);
				} catch (error) {
					if (isProtectedKeyRequired(error)) {
						throw new NodeApiError(this.getNode(), {}, {
							httpCode: '403',
							message: 'Fill in Workspace ID, or use your account admin API key',
							description: 'Firma.dev answered 403 PROTECTED_KEY_REQUIRED: only the account admin API key (the protected workspace key) can create an account-wide webhook. Enter the workspace ID of your API key in Workspace ID.',
						});
					}
					throw new NodeApiError(this.getNode(), error as JsonObject);
				}

				webhookData.webhookId = response.id;
				return true;
			},

			async delete(this: IHookFunctions): Promise<boolean> {
				const webhookData = this.getWorkflowStaticData('node');
				const { webhookId } = webhookData;
				if (!webhookId) return true;

				const credentials = await this.getCredentials('firmaApi');
				const baseUrl = getBaseUrl(credentials as { environment: string; customBaseUrl?: string });

				try {
					await this.helpers.httpRequestWithAuthentication.call(this, 'firmaApi', {
						method: 'DELETE',
						url: `${baseUrl}/webhooks/${webhookId}`,
						json: true,
					});
				} catch (error) {
					if (isProtectedKeyRequired(error)) {
						throw new NodeApiError(this.getNode(), {}, {
							httpCode: '403',
							message: `Firma.dev webhook ${webhookId} is account-wide: only your account admin API key can delete it. Ask an account admin to delete it in Firma.dev, or deactivate this workflow once with that key.`,
							description: `Webhook ${webhookId} was created without a Workspace ID. Ask an account admin to delete it in Firma.dev, or deactivate this workflow once with your account admin API key.`,
						});
					}
					const statusCode = String((error as { httpCode?: string | number }).httpCode);
					if (statusCode !== '404') {
						throw new NodeApiError(this.getNode(), error as JsonObject);
					}
					this.logger.warn(`Firma.dev webhook ${webhookId} was not found when deactivating. If you switched this trigger to another Firma.dev account, delete webhook ${webhookId} in the previous account so it stops sending events.`);
				}

				delete webhookData.webhookId;
				return true;
			},
		},
	};

	async webhook(this: IWebhookFunctions): Promise<IWebhookResponseData> {
		const req = this.getRequestObject();
		const body = this.getBodyData() as IDataObject;

		const credentials = await this.getCredentials('firmaApi');
		const secret = (credentials as { webhookSecret?: string }).webhookSecret;

		if (secret) {
			const signature = req.headers['x-firma-signature'] as string | undefined;
			const signatureOld = req.headers['x-firma-signature-old'] as string | undefined;

			if (!signature) {
				return { webhookResponse: 'Signature missing' };
			}

			const rawBody = JSON.stringify(body);
			const isValid = verifySignature(signature, rawBody, secret)
				|| (signatureOld ? verifySignature(signatureOld, rawBody, secret) : false);

			if (!isValid) {
				return { webhookResponse: 'Invalid signature' };
			}
		}

		return {
			workflowData: [this.helpers.returnJsonArray(body)],
		};
	}
}

function verifySignature(header: string, rawBody: string, secret: string): boolean {
	const parts: Record<string, string> = {};
	for (const pair of header.split(',')) {
		const [key, ...rest] = pair.split('=');
		parts[key] = rest.join('=');
	}

	const timestamp = parts['t'];
	const providedHash = parts['v1'];
	if (!timestamp || !providedHash) return false;

	const signedPayload = `${timestamp}.${rawBody}`;
	const expectedHash = createHmac('sha256', secret).update(signedPayload).digest('hex');

	try {
		return timingSafeEqual(Buffer.from(providedHash, 'hex'), Buffer.from(expectedHash, 'hex'));
	} catch {
		return false;
	}
}
