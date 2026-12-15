// Offline tests for the built trigger. Run after `npm run build`.
import { test } from 'node:test';
import assert from 'node:assert/strict';
import { createRequire } from 'node:module';

const require = createRequire(import.meta.url);
const { NodeApiError } = require('n8n-workflow');
const { FirmaTrigger } = require('../dist/nodes/Firma/FirmaTrigger.node.js');
const { checkExists, create, delete: deleteWebhook } = new FirmaTrigger().webhookMethods.default;

const node = {
	name: 'Firma Trigger',
	type: 'n8n-nodes-firma.firmaTrigger',
	typeVersion: 1,
	position: [0, 0],
	parameters: {},
};
const webhookUrl = 'https://n8n.example/webhook/firma';
const apiUrl = 'https://firma.example';
const events = ['signing_request.completed'];
const protectedKeyBody = {
	error: 'This operation requires a protected workspace API key',
	code: 'PROTECTED_KEY_REQUIRED',
};
const adminKeyMessage = 'Fill in Workspace ID, or use your account admin API key';
const adminKeyDescription = 'Firma.dev answered 403 PROTECTED_KEY_REQUIRED: only the account admin API key (the protected workspace key) can create an account-wide webhook. Enter the workspace ID of your API key in Workspace ID.';

class AxiosError extends Error {
	constructor(status, data) {
		super(`Request failed with status code ${status}`);
		this.response = { status, data };
	}
}

function apiError(status, body) {
	return new NodeApiError(node, new AxiosError(status, body));
}

function stub({ workspaceId = '', postError } = {}) {
	const params = { events, workspaceId };
	const staticData = {};
	const postRequests = [];
	const warnings = [];
	const ctx = {
		getNodeWebhookUrl: () => webhookUrl,
		getNodeParameter: (name) => params[name],
		getCredentials: async () => ({ environment: 'custom', customBaseUrl: apiUrl }),
		getWorkflowStaticData: () => staticData,
		getWorkflow: () => ({ name: 'Signing workflow' }),
		getNode: () => node,
		logger: { warn(message) { warnings.push(message); } },
		helpers: {
			async httpRequestWithAuthentication(credential, options) {
				assert.equal(credential, 'firmaApi');
				if (options.method === 'GET') return { results: [] };
				assert.equal(options.method, 'POST');
				postRequests.push(options);
				if (postError) throw postError;
				return { id: 'webhook-123' };
			},
		},
	};
	return { ctx, staticData, postRequests, warnings };
}

function storedWebhookStub(requestError) {
	const { ctx, staticData, warnings } = stub();
	const webhookId = 'webhook-123';
	const requests = [];
	staticData.webhookId = webhookId;
	ctx.helpers.httpRequestWithAuthentication = async (credential, options) => {
		assert.equal(credential, 'firmaApi');
		requests.push(options);
		throw requestError;
	};
	return { ctx, staticData, webhookId, requests, warnings };
}

for (const [label, postError] of [
	['a parsed body', apiError(403, protectedKeyBody)],
	['a string response body on a plain HTTP error', Object.assign(new Error('Forbidden'), {
		httpCode: '403',
		response: { body: JSON.stringify(protectedKeyBody) },
	})],
	['a numeric httpCode and a response body', Object.assign(new Error('Forbidden'), {
		httpCode: 403,
		response: { body: protectedKeyBody },
	})],
]) {
	test(`trigger create gives the admin key hint for a protected-key 403 with ${label}`, async () => {
		const { ctx, staticData } = stub({ postError });
		await assert.rejects(create.call(ctx), (error) => {
			assert.ok(error instanceof NodeApiError);
			assert.equal(error.message, adminKeyMessage);
			assert.equal(error.description, adminKeyDescription);
			assert.equal(error.httpCode, '403');
			return true;
		});
		assert.deepEqual(staticData, {});
	});
}

for (const [label, postError] of [
	['a different 403 code', apiError(403, { code: 'FORBIDDEN' })],
	['a 500', apiError(500, protectedKeyBody)],
]) {
	test(`trigger create rethrows the original error for ${label}`, async () => {
		const { ctx } = stub({ postError });
		await assert.rejects(create.call(ctx), (error) => {
			assert.equal(error, postError);
			assert.notEqual(error.message, adminKeyMessage);
			return true;
		});
	});
}

test('trigger create wraps a 403 with malformed JSON without giving the admin key hint', async () => {
	const postError = Object.assign(new Error('Forbidden'), {
		httpCode: '403',
		response: { body: '<html>Forbidden</html>' },
	});
	const { ctx } = stub({ postError });
	await assert.rejects(create.call(ctx), (error) => {
		assert.ok(error instanceof NodeApiError);
		assert.notEqual(error.message, adminKeyMessage);
		assert.equal(error.httpCode, '403');
		return true;
	});
});

for (const [label, workspaceId] of [['workspace', 'workspace-123'], ['account-wide', '']]) {
	test(`trigger create sends the ${label} webhook body and stores the returned ID`, async () => {
		const { ctx, staticData, postRequests } = stub({ workspaceId });
		assert.equal(await create.call(ctx), true);
		assert.deepEqual(postRequests, [{
			method: 'POST',
			url: `${apiUrl}/webhooks`,
			body: {
				url: webhookUrl,
				events,
				enabled: true,
				description: 'n8n-managed: Signing workflow',
				...(workspaceId ? { workspace_id: workspaceId } : {}),
			},
			json: true,
		}]);
		assert.deepEqual(staticData, { webhookId: 'webhook-123' });
	});
}

test('trigger checkExists explains how to replace a protected account-wide webhook and keeps its ID', async () => {
	const { ctx, staticData, webhookId, requests } = storedWebhookStub(apiError(403, protectedKeyBody));
	await assert.rejects(checkExists.call(ctx), (error) => {
		assert.ok(error instanceof NodeApiError);
		assert.equal(error.message, `Firma.dev webhook ${webhookId} is account-wide: only your account admin API key can manage it. Ask an account admin to delete it in Firma.dev, or activate and then deactivate this workflow once with that key; then fill in Workspace ID and activate again.`);
		assert.equal(error.description, `Webhook ${webhookId} was created without a Workspace ID. Ask an account admin to delete it in Firma.dev, or activate this workflow once with your account admin API key and then deactivate it. Then fill in Workspace ID and activate again.`);
		assert.equal(error.httpCode, '403');
		return true;
	});
	assert.deepEqual(staticData, { webhookId });
	assert.deepEqual(requests, [{ method: 'GET', url: `${apiUrl}/webhooks/${webhookId}`, json: true }]);
});

test('trigger checkExists warns, removes the stored webhook ID, and returns false on a 404', async () => {
	const requestError = apiError(404, { code: 'NOT_FOUND' });
	assert.equal(requestError.httpCode, '404');
	const { ctx, staticData, webhookId, warnings } = storedWebhookStub(requestError);
	assert.equal(await checkExists.call(ctx), false);
	assert.deepEqual(staticData, {});
	assert.equal(warnings.length, 1);
	assert.ok(warnings[0].includes(webhookId));
});

test('trigger checkExists rethrows the original 500 error', async () => {
	const requestError = apiError(500, { code: 'INTERNAL_ERROR' });
	const { ctx, staticData, webhookId } = storedWebhookStub(requestError);
	await assert.rejects(checkExists.call(ctx), (error) => {
		assert.equal(error, requestError);
		return true;
	});
	assert.deepEqual(staticData, { webhookId });
});

test('trigger delete explains the admin key requirement and keeps the protected webhook ID', async () => {
	const { ctx, staticData, webhookId, requests } = storedWebhookStub(apiError(403, protectedKeyBody));
	await assert.rejects(deleteWebhook.call(ctx), (error) => {
		assert.ok(error instanceof NodeApiError);
		assert.equal(error.message, `Firma.dev webhook ${webhookId} is account-wide: only your account admin API key can delete it. Ask an account admin to delete it in Firma.dev, or deactivate this workflow once with that key.`);
		assert.equal(error.description, `Webhook ${webhookId} was created without a Workspace ID. Ask an account admin to delete it in Firma.dev, or deactivate this workflow once with your account admin API key.`);
		assert.equal(error.httpCode, '403');
		return true;
	});
	assert.deepEqual(staticData, { webhookId });
	assert.deepEqual(requests, [{ method: 'DELETE', url: `${apiUrl}/webhooks/${webhookId}`, json: true }]);
});

test('trigger delete warns, clears the stored webhook ID, and returns true on a 404', async () => {
	const requestError = apiError(404, { code: 'NOT_FOUND' });
	assert.equal(requestError.httpCode, '404');
	const { ctx, staticData, webhookId, warnings } = storedWebhookStub(requestError);
	assert.equal(await deleteWebhook.call(ctx), true);
	assert.deepEqual(staticData, {});
	assert.equal(warnings.length, 1);
	assert.ok(warnings[0].includes(webhookId));
});
