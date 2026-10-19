// AC5 (T-A): offline body tests for buildRequestBody and the declarative routing of the T-A operations.
// Reads the BUILT node from dist/ (run `npm run build` first). No network, no n8n runtime.
import { test } from 'node:test';
import assert from 'node:assert/strict';
import { createRequire } from 'node:module';

const require = createRequire(import.meta.url);
const dist = new URL('../dist/nodes/Firma/', import.meta.url).pathname;
const { buildRequestBody } = require(`${dist}GenericFunctions.js`);
const { NodeOperationError } = require('n8n-workflow');

const op = (path) => require(`${dist}actions/${path}.operation.js`);

// Resolves a dotted parameter path ('recipients.recipientValues') the way getNodeParameter does.
function lookup(params, path) {
	let value = params;
	for (const key of path.split('.')) {
		if (value === null || typeof value !== 'object' || !(key in value)) return undefined;
		value = value[key];
	}
	return value;
}

function stub(params) {
	const binaryReads = [];
	return {
		binaryReads,
		getNodeParameter(name, fallback) {
			const value = lookup(params, name);
			return value === undefined ? fallback : value;
		},
		getNode() {
			return { id: 'n1', name: 'Firma', type: 'n8n-nodes-firma.firma', typeVersion: 1, position: [0, 0], parameters: {} };
		},
		helpers: {
			async getBinaryDataBuffer(property) {
				binaryReads.push(property);
				return Buffer.from('%PDF-1.4 test');
			},
		},
	};
}

async function run(params, body = {}) {
	const context = stub(params);
	const options = await buildRequestBody.call(context, { method: 'POST', url: '/x', body: { ...body } });
	return { body: options.body, binaryReads: context.binaryReads };
}

const PDF_BASE64 = Buffer.from('%PDF-1.4 test').toString('base64');

// ---- D6: document sources ----

test('documentIds source splits the comma-separated ids into document_ids, in order', async () => {
	const { body, binaryReads } = await run({
		documentSource: 'documentIds',
		documentIds: ' 11111111-1111-1111-1111-111111111111, 22222222-2222-2222-2222-222222222222 ,,33333333-3333-3333-3333-333333333333 ',
		binaryProperty: 'data',
	});
	assert.deepEqual(body, {
		document_ids: [
			'11111111-1111-1111-1111-111111111111',
			'22222222-2222-2222-2222-222222222222',
			'33333333-3333-3333-3333-333333333333',
		],
	});
	assert.deepEqual(binaryReads, []);
});

test('documentIds source with no id throws before any request', async () => {
	await assert.rejects(run({ documentSource: 'documentIds', documentIds: ' , ' }), NodeOperationError);
});

test('documentIds source with more than 20 ids throws before any request', async () => {
	const ids = Array.from({ length: 21 }, (_, i) => `id-${i}`).join(',');
	await assert.rejects(run({ documentSource: 'documentIds', documentIds: ids }), NodeOperationError);
});

for (const source of ['template', 'documentId', 'documentIds']) {
	test(`binary is not read for the ${source} source`, async () => {
		const { body, binaryReads } = await run({
			documentSource: source,
			documentIds: 'a',
			binaryProperty: 'data',
		});
		assert.deepEqual(binaryReads, []);
		assert.equal('document' in body, false);
	});
}

test('binary source reads the binary property and sends document', async () => {
	const { body, binaryReads } = await run({ documentSource: 'binary', binaryProperty: 'file' });
	assert.deepEqual(binaryReads, ['file']);
	assert.deepEqual(body, { document: PDF_BASE64 });
});

test('0.1.2-shaped binary operation (no documentSource parameter) still sends document', async () => {
	const { body, binaryReads } = await run({ binaryProperty: 'data' }, { name: 'T' });
	assert.deepEqual(binaryReads, ['data']);
	assert.deepEqual(body, { name: 'T', document: PDF_BASE64 });
});

// ---- D10: seal participants ----

test('sealParticipants list is sent as seal_participants (empty seal_id dropped)', async () => {
	const { body } = await run(
		{
			documentSource: 'template',
			sealParticipants: {
				sealParticipantValues: [
					{ seal_id: '', order: 2, temp_id: 'seal-a' },
					{ seal_id: '44444444-4444-4444-4444-444444444444', order: 3, temp_id: 'seal-b' },
				],
			},
		},
		{ template_id: 't1' },
	);
	assert.deepEqual(body, {
		template_id: 't1',
		seal_participants: [
			{ order: 2, temp_id: 'seal-a' },
			{ seal_id: '44444444-4444-4444-4444-444444444444', order: 3, temp_id: 'seal-b' },
		],
	});
});

test('withoutTemplateSeals sends seal_participants: []', async () => {
	const { body } = await run({ documentSource: 'template', withoutTemplateSeals: true }, { template_id: 't1' });
	assert.deepEqual(body, { template_id: 't1', seal_participants: [] });
});

test('withoutTemplateSeals and a sealParticipants list together throw, and read nothing', async () => {
	const context = stub({
		documentSource: 'binary',
		binaryProperty: 'data',
		withoutTemplateSeals: true,
		sealParticipants: { sealParticipantValues: [{ seal_id: '', order: 1, temp_id: 'seal-a' }] },
	});
	await assert.rejects(
		buildRequestBody.call(context, { method: 'POST', url: '/x', body: {} }),
		NodeOperationError,
	);
	assert.deepEqual(context.binaryReads, []);
});

test('seal-less 0.1.2-shaped template create is unchanged (no seal_participants, no document_ids)', async () => {
	const { body, binaryReads } = await run(
		{
			documentSource: 'template',
			withoutTemplateSeals: false,
			recipients: {
				recipientValues: [
					{ first_name: 'Ana', last_name: '', email: 'ana@example.com', designation: 'signer', order: 0, company: '' },
				],
			},
			settings: { allow_download: true },
		},
		{ name: 'R', template_id: 't1' },
	);
	assert.deepEqual(binaryReads, []);
	assert.deepEqual(body, {
		name: 'R',
		template_id: 't1',
		recipients: [{ first_name: 'Ana', email: 'ana@example.com', designation: 'signer' }],
		settings: { allow_download: true },
	});
});

// ---- D4: settings pass through on create ----

test('create settings pass allow_decline and show_save_for_later through', async () => {
	const { body } = await run(
		{ documentSource: 'template', settings: { allow_decline: false, show_save_for_later: true } },
		{ template_id: 't1' },
	);
	assert.deepEqual(body, { template_id: 't1', settings: { allow_decline: false, show_save_for_later: true } });
});

// ---- Descriptions: routing of the declarative T-A parts ----

function option(fields, collectionName, optionName) {
	const collection = fields.find((field) => field.name === collectionName);
	assert.ok(collection, `collection ${collectionName} missing`);
	const found = collection.options.find((item) => item.name === optionName);
	assert.ok(found, `option ${collectionName}.${optionName} missing`);
	return found;
}

function routedProperty(field) {
	return field.routing?.send?.property;
}

test('D4: allow_decline and show_save_for_later default true on every T-A surface', () => {
	const surfaces = [
		[op('signingRequest/create').fields, 'settings', 'allow_decline', undefined],
		[op('signingRequest/create').fields, 'settings', 'show_save_for_later', undefined],
		[op('template/create').fields, 'settings', 'allow_decline', undefined],
		[op('template/create').fields, 'settings', 'show_save_for_later', undefined],
		[op('signingRequest/updateProperties').fields, 'updateFields', 'allowDecline', 'settings.allow_decline'],
		[op('signingRequest/updateProperties').fields, 'updateFields', 'showSaveForLater', 'settings.show_save_for_later'],
		[op('template/updateProperties').fields, 'updateFields', 'allowDecline', 'settings.allow_decline'],
		[op('template/updateProperties').fields, 'updateFields', 'showSaveForLater', 'settings.show_save_for_later'],
	];
	for (const [fields, collection, name, property] of surfaces) {
		const found = option(fields, collection, name);
		assert.equal(found.type, 'boolean', name);
		assert.equal(found.default, true, `${collection}.${name} default`);
		assert.match(found.description, /^Whether /, `${collection}.${name} description`);
		assert.equal(routedProperty(found), property, `${collection}.${name} routing`);
	}
});

test('D5: updateFull routes name, description, expiration_hours under the properties object', () => {
	for (const [path, prefix] of [
		['signingRequest/updateFull', 'signing_request_properties'],
		['template/updateFull', 'template_properties'],
	]) {
		const { fields } = op(path);
		assert.equal(routedProperty(fields.find((field) => field.name === 'name')), `${prefix}.name`, path);
		assert.equal(routedProperty(option(fields, 'additionalFields', 'description')), `${prefix}.description`, path);
		assert.equal(
			routedProperty(option(fields, 'additionalFields', 'expirationHours')),
			`${prefix}.expiration_hours`,
			path,
		);
	}
});

test('D2: Catalan is in the three T-A language lists', () => {
	for (const path of ['signingRequest/create', 'signingRequest/createAndSend', 'template/duplicate']) {
		const values = option(op(path).fields, 'additionalFields', 'language').options.map((item) => item.value);
		assert.ok(values.includes('ca'), path);
		assert.equal(values.length, 15, path);
	}
});

// D3 was reverted after review: the live API ignores status=declined on the multi-document path and refuses it with 400
// on the production path, so the option is not offered (a published option value can never be removed).
test('D3: declined is not offered as a signing request list status', () => {
	const values = option(op('signingRequest/list').fields, 'filters', 'status').options.map((item) => item.value);
	assert.ok(!values.includes('declined'));
	assert.deepEqual([...values].sort(), ['cancelled', 'deleted', 'expired', 'finished', 'in_progress', 'not_sent']);
});

test('D6: template create and replaceDocument default the document source to binary', () => {
	const create = op('template/create').fields.filter((field) => field.name === 'documentSource');
	const replace = op('template/replaceDocument').fields.filter((field) => field.name === 'documentSource');
	assert.equal(create.length, 1);
	assert.equal(replace.length, 1);
	assert.equal(create[0].default, 'binary');
	assert.deepEqual(create[0].options.map((item) => item.value).sort(), ['binary', 'documentId', 'documentIds']);
	assert.equal(replace[0].default, 'binary');
	assert.deepEqual(replace[0].options.map((item) => item.value).sort(), ['binary', 'documentId']);
	const srSource = op('signingRequest/create').fields.find((field) => field.name === 'documentSource');
	assert.equal(srSource.default, 'template');
	assert.ok(srSource.options.some((item) => item.value === 'documentIds'));
});
