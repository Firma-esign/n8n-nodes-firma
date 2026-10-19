// T-C offline tests. AC5: the workspace custom field preSend (D13 is_preset logic), the JWT, custom field and
// company routing (D12-D14) and the trigger's orphan lookup (D16). Mutation tests: scripts/check-api.mjs turns red
// for a reverted D12 key, a dropped event and a dropped `ca` (AC2), and for a removed event value, a changed default
// and a removed parameter (AC3). Reads the BUILT node from dist/ (run `npm run build` first). No network.
import { test } from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import { createRequire } from 'node:module';

import { checkApi, checkCompat, loadEvents } from '../scripts/check-api.mjs';
import { buildCompat, loadDist } from '../scripts/gen-compat.mjs';

const require = createRequire(import.meta.url);
const distDir = new URL('../dist/', import.meta.url).pathname;
const dist = `${distDir}nodes/Firma/`;
const op = (path) => require(`${dist}actions/${path}.operation.js`);
const spec = JSON.parse(readFileSync(new URL('./openapi.json', import.meta.url), 'utf8'));
const baseline = JSON.parse(readFileSync(new URL('./compat-0.1.2.json', import.meta.url), 'utf8'));

function stub(params) {
	return {
		getNodeParameter(name, fallback) {
			return name in params ? params[name] : fallback;
		},
		getNode() {
			return { name: 'Firma', type: 'n8n-nodes-firma.firma' };
		},
		helpers: {},
	};
}

const field = (fields, operation, name) =>
	fields.find((f) => f.name === name && f.displayOptions?.show?.operation?.includes(operation));
const child = (parameter, name) => parameter.options.find((o) => o.name === name);

// ── D13: workspace custom field preSend ──

const { buildCustomFieldBody } = op('workspace/createCustomField');

test('D13 workspace create: a value sends preset_value with is_preset true', async () => {
	const options = await buildCustomFieldBody.call(stub({ fieldName: 'Client Code', fieldValue: 'ACME-1' }), {
		body: { field_name: 'client_code' },
	});
	assert.deepEqual(options.body, {
		field_name: 'client_code',
		field_label: 'Client Code',
		preset_value: 'ACME-1',
		is_preset: true,
	});
});

test('D13 workspace create: an empty value sends no preset keys', async () => {
	const options = await buildCustomFieldBody.call(stub({ fieldName: 'Client Code', fieldValue: '' }), {});
	assert.deepEqual(options.body, { field_label: 'Client Code' });
});

test('D13 workspace update: only the fields that are set are sent', async () => {
	assert.deepEqual((await buildCustomFieldBody.call(stub({ fieldName: '', fieldValue: 'v2' }), {})).body, {
		preset_value: 'v2',
		is_preset: true,
	});
	assert.deepEqual((await buildCustomFieldBody.call(stub({ fieldName: 'Renamed', fieldValue: '' }), {})).body, {
		field_label: 'Renamed',
	});
	assert.deepEqual((await buildCustomFieldBody.call(stub({}), {})).body, {});
});

test('D13 workspace operations use the preSend and drop the 0.1.2 name/value keys', () => {
	for (const path of ['workspace/createCustomField', 'workspace/updateCustomField']) {
		const { description, fields } = op(path);
		assert.deepEqual(description.routing.send.preSend, [buildCustomFieldBody], path);
		for (const name of ['fieldName', 'fieldValue']) {
			assert.equal(field(fields, description.value, name).routing, undefined, `${path} ${name}`);
		}
	}
	const create = op('workspace/createCustomField').fields;
	assert.equal(child(field(create, 'createCustomField', 'additionalFields'), 'fieldKey').routing.send.property, 'field_name');
});

test('D13 signing request and template custom fields: fieldName is the label, fieldValue is retired', () => {
	for (const path of ['signingRequest/createCustomField', 'template/createCustomField']) {
		const { fields } = op(path);
		assert.equal(field(fields, 'createCustomField', 'fieldName').routing.send.property, 'field_label', path);
		assert.equal(field(fields, 'createCustomField', 'fieldValue'), undefined, path);
		const fieldKey = child(field(fields, 'createCustomField', 'additionalFields'), 'fieldKey');
		assert.equal(fieldKey.routing.send.property, 'field_name', path);
	}
});

// ── D12: JWT body keys ──

test('D12 JWT operations send the keys the API reads; revokes stay masked', () => {
	const key = (path, name) => field(op(path).fields, op(path).description.value, name).routing.send.property;
	assert.equal(key('jwt/generateTemplateToken', 'templateId'), 'companies_workspaces_templates_id');
	assert.equal(key('jwt/generateSigningRequestToken', 'signingRequestId'), 'companies_workspaces_signing_requests_id');
	for (const path of ['jwt/revokeTemplateToken', 'jwt/revokeSigningRequestToken']) {
		const token = field(op(path).fields, op(path).description.value, 'token');
		assert.equal(token.routing.send.property, 'jwt_id', path);
		assert.equal(token.displayName, 'JWT ID', path);
		assert.equal(token.typeOptions?.password, true, path);
	}
});

// ── D14: company ──

test('D14 company updateFull requires the three PUT keys; language is optional', () => {
	const { fields } = op('company/updateFull');
	for (const [name, key] of [['accountOwner', 'account_owner'], ['accountOwnerEmail', 'account_owner_email'], ['website', 'website']]) {
		const parameter = field(fields, 'updateFull', name);
		assert.equal(parameter.required, true, name);
		assert.equal(parameter.routing.send.property, key, name);
	}
	const language = child(field(fields, 'updateFull', 'additionalFields'), 'language');
	assert.equal(language.routing.send.property, 'language');
	const partial = field(op('company/updatePartial').fields, 'updatePartial', 'updateFields');
	assert.deepEqual(
		partial.options.map((o) => o.routing.send.property).sort(),
		['account_owner', 'account_owner_email', 'language', 'name', 'website'],
	);
});

// ── D4: workspace settings ──

test('D4 workspace settings: allow_decline and show_save_for_later default to true', () => {
	const settings = field(op('workspace/updateSettings').fields, 'updateSettings', 'settings');
	for (const [name, key] of [['allowDecline', 'allow_decline'], ['showSaveForLater', 'show_save_for_later']]) {
		const option = child(settings, name);
		assert.equal(option.type, 'boolean', name);
		assert.equal(option.default, true, name);
		assert.equal(option.routing.send.property, key, name);
		assert.match(option.description, /^Whether /, name);
	}
});

// ── D16: trigger orphan lookup ──

function hookStub({ workspaceId, existing = [] }) {
	const calls = [];
	const staticData = {};
	const ctx = {
		getNodeWebhookUrl: () => 'https://n8n.example.com/webhook/abc',
		getNodeParameter: (name) => ({ events: ['signing_request.completed'], workspaceId })[name],
		getCredentials: async () => ({ environment: 'production' }),
		getWorkflowStaticData: () => staticData,
		getWorkflow: () => ({ name: 'Test workflow' }),
		getNode: () => ({ name: 'Firma Trigger' }),
		logger: { warn: () => {} },
		helpers: {
			httpRequestWithAuthentication: {
				call: async (_this, _credential, options) => {
					calls.push(options);
					if (options.method === 'GET') return { results: existing };
					return { id: 'new-webhook' };
				},
			},
		},
	};
	return { ctx, calls, staticData };
}

const { FirmaTrigger } = require(`${dist}FirmaTrigger.node.js`);
const createHook = new FirmaTrigger().webhookMethods.default.create;

test('D16 orphan lookup filters by url and by the trigger workspace', async () => {
	const { ctx, calls } = hookStub({ workspaceId: 'ws-1' });
	await createHook.call(ctx);
	assert.deepEqual(calls[0].qs, { page_size: 200, url: 'https://n8n.example.com/webhook/abc', workspace_id: 'ws-1' });
	assert.equal(calls[1].method, 'POST');
	assert.equal(calls[1].body.workspace_id, 'ws-1');
});

test('D16 orphan lookup without a workspace sends no workspace_id; an exact url match is reused', async () => {
	const { ctx, calls, staticData } = hookStub({
		workspaceId: '',
		existing: [
			{ id: 'other', url: 'https://n8n.example.com/webhook/abcdef' },
			{ id: 'orphan', url: 'https://n8n.example.com/webhook/abc' },
		],
	});
	await createHook.call(ctx);
	assert.deepEqual(calls[0].qs, { page_size: 200, url: 'https://n8n.example.com/webhook/abc' });
	assert.equal(calls[1].method, 'PUT');
	assert.equal(calls[1].url.endsWith('/webhooks/orphan'), true);
	assert.equal(staticData.webhookId, 'orphan');
});

// ── D1: shared event constant ──

test('D1 the trigger, webhook create and webhook update use the shared event list', () => {
	const { webhookEventOptions } = require(`${dist}webhookEvents.js`);
	const trigger = new FirmaTrigger().description.properties.find((p) => p.name === 'events');
	assert.equal(trigger.options, webhookEventOptions);
	assert.equal(field(op('webhook/create').fields, 'create', 'events').options, webhookEventOptions);
	const update = field(op('webhook/update').fields, 'update', 'updateFields');
	assert.equal(child(update, 'events').options, webhookEventOptions);
	assert.equal(webhookEventOptions.filter((o) => o.name.endsWith(' (Not Sent)')).length, 8);
});

// ── Mutation tests for scripts/check-api.mjs ──

// Deep clone that keeps functions (preSend) by reference.
function clone(value) {
	if (Array.isArray(value)) return value.map(clone);
	if (value && typeof value === 'object') {
		return Object.fromEntries(Object.entries(value).map(([key, inner]) => [key, clone(inner)]));
	}
	return value;
}

function current() {
	const { nodes, credentials } = loadDist(distDir);
	return {
		firma: clone(nodes.find((node) => node.name === 'firma')),
		trigger: clone(nodes.find((node) => node.name === 'firmaTrigger')),
		credentials: clone(credentials),
		events: clone(loadEvents(distDir)),
	};
}

function apiFailures(state) {
	return checkApi({ firma: state.firma, trigger: state.trigger, events: state.events, spec });
}

function compatFailures(state) {
	return checkCompat(baseline, buildCompat({ nodes: [state.firma, state.trigger], credentials: state.credentials }));
}

// Asserts the mutation adds a failure matching `pattern` that the unmutated build does not have.
function assertTurnsRed(failures, before, pattern) {
	assert.equal(before.some((f) => pattern.test(f)), false, `unmutated build already fails ${pattern}`);
	assert.ok(failures.some((f) => pattern.test(f)), `expected a failure matching ${pattern}, got:\n${failures.join('\n')}`);
}

const findProperty = (description, name, operation) =>
	description.properties.find((p) => p.name === name && p.displayOptions?.show?.operation?.includes(operation));

test('AC2 mutation: reverting a D12 key turns the check red', () => {
	const before = apiFailures(current());
	const state = current();
	findProperty(state.firma, 'templateId', 'generateTemplateToken').routing.send.property = 'template_id';
	const failures = apiFailures(state);
	assertTurnsRed(failures, before, /^AC2\(b\) jwt\.generateTemplateToken templateId: body key "template_id" is not in the spec/);
	assertTurnsRed(failures, before, /^AC2\(c\) jwt\.generateTemplateToken: required body key "companies_workspaces_templates_id"/);
});

test('AC2 mutation: dropping an event turns the check red', () => {
	const before = apiFailures(current());
	const state = current();
	state.events = state.events.filter((event) => event.value !== 'organization_seal.created');
	assertTurnsRed(apiFailures(state), before, /^AC2\(d\) webhook event "organization_seal\.created" .* is missing from the constant/);
});

test('AC2 mutation: dropping ca turns the check red', () => {
	const before = apiFailures(current());
	const state = current();
	const language = findProperty(state.firma, 'language', 'getDefaults');
	language.options = language.options.filter((option) => option.value !== 'ca');
	assertTurnsRed(apiFailures(state), before, /^AC2\(e\) emailTemplate\.getDefaults language: language "ca" is missing/);
});

test('AC3 mutation: removing an event value turns the check red', () => {
	const before = compatFailures(current());
	const state = current();
	const events = state.trigger.properties.find((p) => p.name === 'events');
	events.options = events.options.filter((option) => option.value !== 'template.created');
	assertTurnsRed(compatFailures(state), before, /^AC3 firmaTrigger\.events: option value "template\.created" was removed/);
});

test('AC3 mutation: changing a default turns the check red', () => {
	const before = compatFailures(current());
	const state = current();
	findProperty(state.firma, 'limit', 'list').default = 100;
	assertTurnsRed(compatFailures(state), before, /^AC3 firma:\w+\.list\.limit: default changed from 50 to 100/);
});

test('AC3 mutation: removing a parameter turns the check red', () => {
	const before = compatFailures(current());
	const state = current();
	state.firma.properties = state.firma.properties.filter(
		(p) => !(p.name === 'webhookId' && p.displayOptions?.show?.operation?.includes('get')),
	);
	assertTurnsRed(compatFailures(state), before, /^AC3 firma:webhook\.get\.webhookId: parameter was removed/);
});

test('AC3 mutation: a new required parameter with an empty default turns the check red', () => {
	const before = compatFailures(current());
	const state = current();
	state.firma.properties.push({
		displayName: 'Extra',
		name: 'extra',
		type: 'string',
		required: true,
		default: '',
		displayOptions: { show: { resource: ['webhook'], operation: ['get'] } },
	});
	assertTurnsRed(compatFailures(state), before, /^AC3 firma:webhook\.get\.extra: new required parameter/);
});

test('AC3 mutation: hiding a 0.1.2 parameter under its 0.1.2 values turns the check red', () => {
	const before = compatFailures(current());
	const state = current();
	const binaryProperty = state.firma.properties.find(
		(p) =>
			p.name === 'binaryProperty' &&
			p.displayOptions?.show?.resource?.includes('signingRequest') &&
			p.displayOptions?.show?.operation?.includes('create'),
	);
	binaryProperty.displayOptions = {
		...binaryProperty.displayOptions,
		show: { ...binaryProperty.displayOptions.show, documentSource: ['documentIds'] },
	};
	assertTurnsRed(
		compatFailures(state),
		before,
		/^AC3 firma:signingRequest\.create\.binaryProperty: no longer displayed when documentSource=binary/,
	);
});

test('AC2 mutation: a misspelled parameter in a routing URL turns the check red', () => {
	const before = apiFailures(current());
	const state = current();
	const selector = state.firma.properties.find(
		(p) => p.name === 'operation' && p.displayOptions?.show?.resource?.includes('signingRequest'),
	);
	const download = selector.options.find((option) => option.value === 'downloadDocument');
	download.routing.request.url = download.routing.request.url.replace('setDocumentId', 'setDocumentld');
	assertTurnsRed(
		apiFailures(state),
		before,
		/^AC2\(p\) signingRequest\.downloadDocument operation downloadDocument: \$parameter "setDocumentld" is not a parameter of this operation/,
	);
});
