#!/usr/bin/env node
// Checks the BUILT node (dist/) against the Firma OpenAPI spec (AC2) and against the 0.1.2 saved-workflow contract
// (AC3). Run `npm run build` first.
//
// Usage: node scripts/check-api.mjs [--spec <path|url>] [--dist <dir>] [--compat <file>] [--skip-compat]
//   --spec    OpenAPI document to check against (default: test/openapi.json, the vendored copy of the Firma app's
//             public/openapi.json). The scheduled api-drift workflow passes the live https://app.firma.dev/openapi.json.
//   --dist    build to check (default: dist/)
//   --compat  saved-workflow snapshot of 0.1.2 (default: test/compat-0.1.2.json, written by scripts/gen-compat.mjs)
//
// AC2 (a) every node route (method + path; the domain scope ternary expanded) is a spec operation, and every spec
//         operation is routed or listed in NOT_COVERED;
//     (b) every routing.send key of type body or query (dotted paths included), and every key a preSend adds
//         (PRESEND_KEYS), exists in the operation's resolved request schema (oneOf/allOf merged) or query parameters,
//         except the HANDLER_ONLY allowlist;
//     (c) every spec-required body key of a routed operation is sent by some parameter or preSend key;
//     (d) the shared webhook event constant equals the spec's events plus exactly the NOT_SENT_EVENTS, and the
//         trigger, webhook create and webhook update lists equal the constant;
//     (e) every language option list equals the spec's language codes;
//     (p) every $parameter an operation's routing reads (URL, query, body, send value, paginate) is a parameter of that
//         resource and operation.
// AC3 the built descriptions keep every 0.1.2 resource, operation, parameter, type, default and option value
//     (RETIRED and NEW_REQUIRED_OK are the only exceptions), and every 0.1.2 parameter is still displayed wherever a
//     0.1.2 workflow displayed it.

import { readFileSync } from 'node:fs';
import { createRequire } from 'node:module';
import path from 'node:path';
import { fileURLToPath, pathToFileURL } from 'node:url';

import { appliesTo, buildCompat, loadDist } from './gen-compat.mjs';

const require = createRequire(import.meta.url);
const ROOT = path.resolve(path.dirname(fileURLToPath(import.meta.url)), '..');

// Spec operations the node deliberately does not call (plan section 3 "Out of scope" and D9).
export const NOT_COVERED = [
	'DELETE /company/logo',
	'POST /company/logo',
	'GET /company/settings',
	'PUT /company/settings',
	'GET /company/signer-terms',
	'DELETE /company/signer-terms/{language}',
	'PUT /company/signer-terms/{language}',
	'POST /seals',
	'PATCH /seals/{id}',
	'DELETE /seals/{id}/erase',
	'GET /signing-requests/{id}/signers/{signer_id}/files/{field_id}',
	'GET /signing-requests/{id}/signers/{signer_id}/initials',
	'GET /signing-requests/{id}/signers/{signer_id}/signature',
	'GET /signing-requests/{id}/signers/{signer_id}/stamps/{field_id}',
	'POST /templates/{id}/copy',
	'GET /workspace/{workspace_id}/signer-terms',
	'DELETE /workspace/{workspace_id}/signer-terms/{language}',
	'PUT /workspace/{workspace_id}/signer-terms/{language}',
	'DELETE /workspaces/{id}/logo',
	'POST /workspaces/{id}/logo',
];

// Keys the handler reads but the spec does not declare, per spec operation.
export const HANDLER_ONLY = {
	'GET /signing-requests': ['exclude_deleted'],
	'POST /signing-requests': ['document_id'],
	// lambda/signing-request-api/src/routes/signing-requests-create-and-send-handler.ts:683-699 reads these four.
	'POST /signing-requests/create-and-send': [
		'settings.allow_presigning_download',
		'settings.disable_guided_navigation',
		'settings.require_otp_verification',
		'settings.show_qr_code',
	],
	'POST /templates/{id}/duplicate': ['language', 'workspace_id'],
	'POST /webhooks': ['description', 'enabled'],
	'PUT /webhooks/{id}': ['description', 'enabled'],
};

// Body keys a preSend function adds, per `resource.operation`. `children` maps a collection / fixedCollection
// parameter whose child names are sent as-is to the body path they are sent under. An operation with a preSend must
// be listed (an empty `body` would mean the preSend only validates).
export const PRESEND_KEYS = {
	'document.upload': { body: ['content_type', 'file_name', 'file_size'] },
	'signingRequest.create': {
		body: ['document', 'document_ids', 'recipients', 'seal_participants', 'settings'],
		children: { recipients: 'recipients', sealParticipants: 'seal_participants', settings: 'settings' },
	},
	'signingRequest.createAndSend': {
		body: ['document', 'document_ids', 'recipients', 'seal_participants', 'settings'],
		children: { recipients: 'recipients', sealParticipants: 'seal_participants', settings: 'settings' },
	},
	'signingRequest.updateDocument': { body: ['document_id', 'label'] },
	'template.create': {
		body: ['document', 'document_ids', 'settings'],
		children: { settings: 'settings' },
	},
	'template.replaceDocument': { body: ['document'] },
	'template.updateDocument': { body: ['document_id', 'label'] },
	'workspace.createCustomField': { body: ['field_label', 'is_preset', 'preset_value'] },
	'workspace.updateCustomField': { body: ['field_label', 'is_preset', 'preset_value'] },
};

// Events the API accepts but no Firma code sends (removed from the spec enum in 01.40.02, kept in the node, D1).
export const NOT_SENT_EVENTS = [
	'signing_request.document.updated',
	'signing_request.field.filled',
	'signing_request.recipient.added',
	'signing_request.recipient.updated',
	'template.created',
	'template.deleted',
	'template.field.added',
	'workspace.deleted',
];
export const NOT_SENT_SUFFIX = ' (Not Sent)';

// AC3 exceptions, as `<node>:<resource>.<operation>.<parameter>`.
export const RETIRED = [
	'firma:signingRequest.createCustomField.fieldValue',
	'firma:template.createCustomField.fieldValue',
];
export const NEW_REQUIRED_OK = [
	'firma:company.updateFull.accountOwner',
	'firma:company.updateFull.accountOwnerEmail',
	'firma:company.updateFull.website',
];

const HTTP_METHODS = ['get', 'post', 'put', 'patch', 'delete'];
const PLACEHOLDER = 'XPARAMX';
const PARAMETER_READ = /\$parameter(?:\.(\w+)|\[["'](\w+)["']\])/g;
const SUBSTITUTION = /^\$parameter(?:\.\w+|\[["']\w+["']\])$/;

/** `METHOD /path/{}` with every path parameter collapsed, so node and spec routes compare. */
export function routeKey(method, urlPath) {
	return `${method.toUpperCase()} ${urlPath.replace(/\{[^}]*\}/g, '{}').replaceAll(PLACEHOLDER, '{}')}`;
}

// ── spec helpers ──

function deref(spec, node) {
	let current = node;
	for (let guard = 0; current && current.$ref && guard < 50; guard++) {
		current = current.$ref
			.replace(/^#\//, '')
			.split('/')
			.reduce((object, key) => object?.[key.replaceAll('~1', '/').replaceAll('~0', '~')], spec);
	}
	return current;
}

function specOperations(spec) {
	const operations = new Map();
	for (const [specPath, pathItem] of Object.entries(spec.paths ?? {})) {
		for (const method of HTTP_METHODS) {
			if (!pathItem[method]) continue;
			operations.set(routeKey(method, specPath), {
				label: `${method.toUpperCase()} ${specPath}`,
				pathItem,
				operation: pathItem[method],
			});
		}
	}
	return operations;
}

function requestSchema(spec, specOperation) {
	const body = deref(spec, specOperation.operation.requestBody);
	const schema = body?.content?.['application/json']?.schema;
	return schema ? deref(spec, schema) : undefined;
}

function queryParameters(spec, specOperation) {
	return [...(specOperation.pathItem.parameters ?? []), ...(specOperation.operation.parameters ?? [])]
		.map((parameter) => deref(spec, parameter))
		.filter((parameter) => parameter?.in === 'query')
		.map((parameter) => parameter.name);
}

// Properties of a schema with allOf / oneOf / anyOf members merged in; arrays are stepped into.
function mergedProperties(spec, schema, depth = 0) {
	let current = deref(spec, schema);
	while (current && current.type === 'array' && current.items) current = deref(spec, current.items);
	const merged = { properties: {}, open: false };
	if (!current || depth > 20) return merged;
	Object.assign(merged.properties, current.properties ?? {});
	if (current.additionalProperties === true || typeof current.additionalProperties === 'object') {
		merged.open = true;
	}
	for (const member of [...(current.allOf ?? []), ...(current.oneOf ?? []), ...(current.anyOf ?? [])]) {
		const inner = mergedProperties(spec, member, depth + 1);
		for (const [key, value] of Object.entries(inner.properties)) {
			merged.properties[key] ??= value;
		}
		merged.open ||= inner.open;
	}
	return merged;
}

function schemaHasPath(spec, schema, segments) {
	if (segments.length === 0) return true;
	const { properties, open } = mergedProperties(spec, schema);
	const next = properties[segments[0]];
	if (next === undefined) return open;
	return schemaHasPath(spec, next, segments.slice(1));
}

// Required keys of a request schema: `all` must be sent; when `variants` is non-empty one variant's keys must be.
function requiredKeys(spec, schema, depth = 0) {
	const current = deref(spec, schema);
	const result = { all: new Set(current?.required ?? []), variants: [] };
	if (!current || depth > 20) return result;
	for (const member of current.allOf ?? []) {
		const inner = requiredKeys(spec, member, depth + 1);
		for (const key of inner.all) result.all.add(key);
		result.variants.push(...inner.variants);
	}
	for (const member of [...(current.oneOf ?? []), ...(current.anyOf ?? [])]) {
		const inner = requiredKeys(spec, member, depth + 1);
		result.variants.push(new Set([...inner.all]));
	}
	return result;
}

function specLanguageCodes(spec) {
	const enums = [];
	const visit = (node, key) => {
		if (!node || typeof node !== 'object') return;
		if (Array.isArray(node)) {
			node.forEach((item) => visit(item));
			return;
		}
		if (key === 'language' && Array.isArray(node.enum)) enums.push(node.enum);
		if (node.name === 'language' && Array.isArray(node.schema?.enum)) enums.push(node.schema.enum);
		for (const [childKey, child] of Object.entries(node)) {
			visit(child, childKey === 'properties' ? undefined : childKey);
			if (childKey === 'properties' && child && typeof child === 'object') {
				for (const [propertyName, property] of Object.entries(child)) visit(property, propertyName);
			}
		}
	};
	visit(spec);
	return enums;
}

function webhookEventEnums(spec) {
	const enums = {};
	for (const [method, specPath] of [['post', '/webhooks'], ['put', '/webhooks/{id}']]) {
		const operation = spec.paths?.[specPath]?.[method];
		if (!operation) continue;
		const { properties } = mergedProperties(spec, requestSchema(spec, { operation }));
		const events = deref(spec, properties.events);
		const items = deref(spec, events?.items);
		if (Array.isArray(items?.enum)) enums[`${method.toUpperCase()} ${specPath}`] = items.enum;
	}
	return enums;
}

// ── node helpers ──

function operationSelector(description, resource) {
	return description.properties.find((p) => p.name === 'operation' && appliesTo(p, resource, undefined));
}

function operationFields(description, resource, operation) {
	return description.properties.filter(
		(p) => p.name !== 'resource' && p.name !== 'operation' && appliesTo(p, resource, operation),
	);
}

/** Every resource.operation of the node with its description and fields. */
export function nodeOperations(description) {
	const resourceProperty = description.properties.find((p) => p.name === 'resource');
	const operations = [];
	for (const resource of resourceProperty.options.map((option) => option.value)) {
		const selector = operationSelector(description, resource);
		for (const option of selector?.options ?? []) {
			operations.push({
				id: `${resource}.${option.value}`,
				resource,
				operation: option.value,
				option,
				fields: operationFields(description, resource, option.value),
			});
		}
	}
	return operations;
}

function evaluateUrl(url, values) {
	if (typeof url !== 'string') return undefined;
	if (!url.startsWith('=')) return url;
	const parameter = new Proxy(
		{},
		{ get: (_target, key) => (typeof key === 'string' && key in values ? values[key] : PLACEHOLDER) },
	);
	return url.slice(1).replace(/\{\{([\s\S]+?)\}\}/g, (_match, expression) => {
		if (SUBSTITUTION.test(expression.trim())) return PLACEHOLDER;
		const evaluate = new Function('$parameter', `return (${expression});`);
		return String(evaluate(parameter));
	});
}

/** Every concrete route of an operation; options parameters the URL reads (the domain `scope`) are expanded. */
export function operationRoutes(nodeOperation) {
	const request = nodeOperation.option.routing?.request;
	if (!request?.method || !request?.url) return [];
	// A `{{$parameter.x}}` that is only substituted is a path value; parameters read by a larger expression (the
	// domain `scope` ternary) choose the path and are expanded.
	const referenced = [...String(request.url).matchAll(/\{\{([\s\S]+?)\}\}/g)]
		.map((match) => match[1].trim())
		.filter((expression) => !SUBSTITUTION.test(expression))
		.flatMap((expression) => [...expression.matchAll(PARAMETER_READ)].map((match) => match[1] ?? match[2]));
	const expandable = nodeOperation.fields.filter(
		(field) => field.type === 'options' && referenced.includes(field.name),
	);
	let combinations = [{}];
	for (const field of expandable) {
		combinations = combinations.flatMap((combination) =>
			field.options.map((option) => ({ ...combination, [field.name]: option.value })),
		);
	}
	return [...new Set(combinations.map((values) => routeKey(request.method, evaluateUrl(request.url, values))))];
}

function hasPreSend(nodeOperation) {
	let found = (nodeOperation.option.routing?.send?.preSend ?? []).length > 0;
	walkParameters(nodeOperation.fields, (parameter) => {
		if ((parameter.routing?.send?.preSend ?? []).length > 0) found = true;
	});
	return found;
}

function walkParameters(parameters, visit, label = '') {
	for (const parameter of parameters) {
		const here = label ? `${label}.${parameter.name}` : parameter.name;
		visit(parameter, here);
		if (parameter.type === 'collection') walkParameters(parameter.options ?? [], visit, here);
		if (parameter.type === 'fixedCollection') {
			for (const group of parameter.options ?? []) walkParameters(group.values ?? [], visit, `${here}.${group.name}`);
		}
		if (parameter.type === 'options' || parameter.type === 'multiOptions') {
			for (const option of parameter.options ?? []) {
				if (option.routing) visit({ name: option.value, routing: option.routing }, `${here}=${option.value}`);
			}
		}
	}
}

/** Every `$parameter.x` / `$parameter["x"]` an operation's routing reads, with where it is read. */
export function parameterReferences(nodeOperation) {
	const references = [];
	const collect = (value, label) => {
		if (typeof value === 'string') {
			for (const match of value.matchAll(PARAMETER_READ)) references.push({ name: match[1] ?? match[2], label });
		} else if (Array.isArray(value)) {
			value.forEach((item) => collect(item, label));
		} else if (value && typeof value === 'object') {
			Object.values(value).forEach((item) => collect(item, label));
		}
	};
	collect(nodeOperation.option.routing, `operation ${nodeOperation.operation}`);
	walkParameters(nodeOperation.fields, (parameter, label) => collect(parameter.routing, label));
	return references;
}

/** Every body / query key an operation sends through declarative routing. */
export function routedKeys(nodeOperation) {
	const keys = [];
	const fromRouting = (routing, label) => {
		if (!routing) return;
		const send = routing.send;
		if (send?.property !== undefined) {
			keys.push({ type: send.type, key: send.property, label });
		}
		for (const key of Object.keys(routing.request?.qs ?? {})) keys.push({ type: 'query', key, label });
		if (routing.request?.body && typeof routing.request.body === 'object') {
			for (const key of Object.keys(routing.request.body)) keys.push({ type: 'body', key, label });
		}
		for (const key of Object.keys(routing.operations?.pagination?.properties?.request?.qs ?? {})) {
			keys.push({ type: 'query', key, label: `${label} pagination` });
		}
	};
	fromRouting(nodeOperation.option.routing, `operation ${nodeOperation.operation}`);
	walkParameters(nodeOperation.fields, (parameter, label) => fromRouting(parameter.routing, label));
	return keys;
}

function preSendKeys(nodeOperation, failures) {
	const declared = PRESEND_KEYS[nodeOperation.id];
	if (!declared) return [];
	const keys = declared.body.map((key) => ({ type: 'body', key, label: 'PRESEND_KEYS' }));
	for (const [parameterName, bodyPath] of Object.entries(declared.children ?? {})) {
		const parameter = nodeOperation.fields.find((field) => field.name === parameterName);
		if (!parameter) {
			failures.push(`AC2(b) PRESEND_KEYS ${nodeOperation.id}: parameter "${parameterName}" is not on this operation`);
			continue;
		}
		const children =
			parameter.type === 'fixedCollection'
				? (parameter.options ?? []).flatMap((group) => group.values ?? [])
				: (parameter.options ?? []);
		for (const child of children) {
			if (child.routing?.send) continue;
			keys.push({ type: 'body', key: `${bodyPath}.${child.name}`, label: `PRESEND_KEYS ${parameterName}.${child.name}` });
		}
	}
	return keys;
}

function findLanguageLists(parameters, found, label = '') {
	walkParameters(parameters, (parameter, here) => {
		if (parameter.name === 'language' && parameter.type === 'options') found.push({ label: `${label}${here}`, parameter });
	});
}

function findEventOptions(nodeOperation) {
	let options;
	walkParameters(nodeOperation?.fields ?? [], (parameter) => {
		if (parameter.name === 'events' && parameter.type === 'multiOptions') options = parameter.options;
	});
	return options;
}

function sameOptions(a, b) {
	return JSON.stringify(a.map((o) => [o.name, o.value])) === JSON.stringify(b.map((o) => [o.name, o.value]));
}

// ── AC2 ──

/**
 * @param {{ firma: object, trigger: object, events: Array<{name: string, value: string}> | undefined, spec: object }} input
 * @returns {string[]} named failures (empty = pass)
 */
export function checkApi({ firma, trigger, events, spec }) {
	const failures = [];
	const specOps = specOperations(spec);
	const operations = nodeOperations(firma);
	const routed = new Map();

	for (const nodeOperation of operations) {
		const routes = operationRoutes(nodeOperation);
		if (routes.length === 0) failures.push(`AC2(a) ${nodeOperation.id}: no routing.request method/url`);
		for (const route of routes) {
			if (!specOps.has(route)) {
				failures.push(`AC2(a) ${nodeOperation.id}: route ${route} is not a spec operation`);
				continue;
			}
			routed.set(route, nodeOperation.id);
		}
	}
	const notCovered = new Set(NOT_COVERED.map((entry) => routeKey(...entry.split(' '))));
	for (const [key, specOperation] of specOps) {
		if (!routed.has(key) && !notCovered.has(key)) {
			failures.push(`AC2(a) spec operation ${specOperation.label} is neither routed nor in NOT_COVERED`);
		}
	}
	for (const entry of NOT_COVERED) {
		const key = routeKey(...entry.split(' '));
		if (!specOps.has(key)) failures.push(`AC2(a) NOT_COVERED entry ${entry} is not a spec operation (stale)`);
		else if (routed.has(key)) failures.push(`AC2(a) NOT_COVERED entry ${entry} is routed by ${routed.get(key)} (stale)`);
	}

	for (const nodeOperation of operations) {
		const names = new Set(['resource', 'operation', ...nodeOperation.fields.map((field) => field.name)]);
		for (const { name, label } of parameterReferences(nodeOperation)) {
			if (!names.has(name)) {
				failures.push(`AC2(p) ${nodeOperation.id} ${label}: $parameter "${name}" is not a parameter of this operation`);
			}
		}
	}

	const handlerOnlyUsed = new Set();
	for (const id of Object.keys(PRESEND_KEYS)) {
		const nodeOperation = operations.find((candidate) => candidate.id === id);
		if (!nodeOperation) failures.push(`AC2(b) PRESEND_KEYS names ${id}, which is not a node operation`);
		else if (!hasPreSend(nodeOperation)) failures.push(`AC2(b) PRESEND_KEYS names ${id}, which has no preSend`);
	}
	for (const nodeOperation of operations) {
		if (hasPreSend(nodeOperation) && !PRESEND_KEYS[nodeOperation.id]) {
			failures.push(`AC2(b) ${nodeOperation.id} has a preSend but no PRESEND_KEYS entry`);
		}
		const keys = [...routedKeys(nodeOperation), ...preSendKeys(nodeOperation, failures)];
		for (const route of operationRoutes(nodeOperation)) {
			const specOperation = specOps.get(route);
			if (!specOperation) continue;
			const schema = requestSchema(spec, specOperation);
			const query = queryParameters(spec, specOperation);
			const allowed = HANDLER_ONLY[specOperation.label] ?? [];
			for (const { type, key, label } of keys) {
				if (type !== 'body' && type !== 'query') {
					failures.push(`AC2(b) ${nodeOperation.id} ${label}: routing.send type "${type}" is not body or query`);
					continue;
				}
				if (typeof key !== 'string' || key.startsWith('=')) {
					failures.push(`AC2(b) ${nodeOperation.id} ${label}: routing.send property must be a literal key`);
					continue;
				}
				const inSpec =
					type === 'query' ? query.includes(key) : schema !== undefined && schemaHasPath(spec, schema, key.split('.'));
				if (inSpec) continue;
				if (allowed.includes(key)) {
					handlerOnlyUsed.add(`${specOperation.label} ${key}`);
					continue;
				}
				failures.push(
					`AC2(b) ${nodeOperation.id} ${label}: ${type} key "${key}" is not in the spec for ${specOperation.label}`,
				);
			}
			if (schema !== undefined) {
				const sent = new Set(keys.filter((k) => k.type === 'body').map((k) => String(k.key).split('.')[0]));
				const required = requiredKeys(spec, schema);
				for (const key of required.all) {
					if (!sent.has(key)) {
						failures.push(`AC2(c) ${nodeOperation.id}: required body key "${key}" of ${specOperation.label} is never sent`);
					}
				}
				const { variants } = required;
				if (variants.length > 0 && !variants.some((variant) => [...variant].every((key) => sent.has(key)))) {
					const options = variants.map((variant) => [...variant].join('+')).join(' | ');
					failures.push(`AC2(c) ${nodeOperation.id}: no oneOf/anyOf variant of ${specOperation.label} is sendable (${options})`);
				}
			}
		}
	}
	for (const [label, keys] of Object.entries(HANDLER_ONLY)) {
		for (const key of keys) {
			if (!handlerOnlyUsed.has(`${label} ${key}`)) {
				failures.push(`AC2(b) HANDLER_ONLY ${label} "${key}" is unused or now in the spec (stale)`);
			}
		}
	}

	failures.push(...checkEvents({ firma, trigger, events, spec, operations }));
	failures.push(...checkLanguages({ firma, spec }));
	return failures;
}

function checkEvents({ trigger, events, spec, operations }) {
	const failures = [];
	if (!Array.isArray(events) || events.length === 0) {
		return ['AC2(d) the shared webhook event constant (dist/nodes/Firma/webhookEvents.js) is missing or empty'];
	}
	const values = events.map((event) => event.value);
	if (new Set(values).size !== values.length) failures.push('AC2(d) the webhook event constant has duplicate values');
	const enums = webhookEventEnums(spec);
	if (Object.keys(enums).length === 0) failures.push('AC2(d) the spec has no webhook events enum');
	for (const [label, specEvents] of Object.entries(enums)) {
		const expected = new Set([...specEvents, ...NOT_SENT_EVENTS]);
		for (const value of expected) {
			if (!values.includes(value)) failures.push(`AC2(d) webhook event "${value}" (${label}) is missing from the constant`);
		}
		for (const value of values) {
			if (!expected.has(value)) failures.push(`AC2(d) webhook event "${value}" is neither in ${label} nor a Not Sent event`);
		}
		for (const value of NOT_SENT_EVENTS) {
			if (specEvents.includes(value)) {
				failures.push(`AC2(d) Not Sent event "${value}" is in the ${label} enum again: drop it from NOT_SENT_EVENTS and its label`);
			}
		}
	}
	for (const event of events) {
		const labelled = event.name.endsWith(NOT_SENT_SUFFIX);
		const notSent = NOT_SENT_EVENTS.includes(event.value);
		if (labelled !== notSent) {
			failures.push(`AC2(d) webhook event "${event.value}" name "${event.name}" ${notSent ? 'lacks' : 'must not carry'} the "${NOT_SENT_SUFFIX.trim()}" suffix`);
		}
	}
	const sorted = [...events].sort((a, b) => a.name.localeCompare(b.name));
	if (!sameOptions(events, sorted)) failures.push('AC2(d) the webhook event constant is not sorted by name');

	const triggerEvents = trigger?.properties.find((p) => p.name === 'events')?.options;
	const lists = {
		'trigger events': triggerEvents,
		'webhook.create events': findEventOptions(operations.find((o) => o.id === 'webhook.create')),
		'webhook.update events': findEventOptions(operations.find((o) => o.id === 'webhook.update')),
	};
	for (const [label, options] of Object.entries(lists)) {
		if (!options) failures.push(`AC2(d) ${label}: no events option list found`);
		else if (!sameOptions(options, events)) failures.push(`AC2(d) ${label} differ from the shared webhook event constant`);
	}
	return failures;
}

function checkLanguages({ firma, spec }) {
	const failures = [];
	const enums = specLanguageCodes(spec);
	if (enums.length === 0) return ['AC2(e) the spec has no language enum'];
	const codes = enums[0];
	if (!enums.every((codesHere) => JSON.stringify([...codesHere].sort()) === JSON.stringify([...codes].sort()))) {
		failures.push('AC2(e) the spec language enums disagree with each other');
	}
	const lists = [];
	for (const nodeOperation of nodeOperations(firma)) findLanguageLists(nodeOperation.fields, lists, `${nodeOperation.id} `);
	if (lists.length === 0) failures.push('AC2(e) no language option list found in the node');
	for (const { label, parameter } of lists) {
		const values = parameter.options.map((option) => option.value);
		for (const code of codes) {
			if (!values.includes(code)) failures.push(`AC2(e) ${label}: language "${code}" is missing`);
		}
		for (const value of values) {
			if (!codes.includes(value)) failures.push(`AC2(e) ${label}: language "${value}" is not a spec language`);
		}
	}
	return failures;
}

// ── AC3 ──

const isEmptyDefault = (value) =>
	value === '' ||
	value === null ||
	value === undefined ||
	(Array.isArray(value) && value.length === 0) ||
	(typeof value === 'object' && value !== null && !Array.isArray(value) && Object.keys(value).length === 0);

const baseName = (key) => key.replace(/#\d+$/, '');

function variantsOf(map, name) {
	return Object.keys(map)
		.filter((key) => baseName(key) === name)
		.map((key) => map[key]);
}

function shapeFailures(oldShape, newShape, label) {
	const failures = [];
	if (oldShape.type !== newShape.type) {
		failures.push(`AC3 ${label}: type changed from ${oldShape.type} to ${newShape.type}`);
	}
	if (JSON.stringify(oldShape.default) !== JSON.stringify(newShape.default)) {
		failures.push(`AC3 ${label}: default changed from ${JSON.stringify(oldShape.default)} to ${JSON.stringify(newShape.default)}`);
	}
	for (const value of oldShape.options ?? []) {
		if (!(newShape.options ?? []).includes(value)) failures.push(`AC3 ${label}: option value "${value}" was removed`);
	}
	if (oldShape.children) {
		failures.push(...mapFailures(oldShape.children, newShape.children ?? {}, label, { nested: true }));
	}
	for (const [group, children] of Object.entries(oldShape.groups ?? {})) {
		const newGroup = newShape.groups?.[group];
		if (!newGroup) failures.push(`AC3 ${label}: fixedCollection group "${group}" was removed`);
		else failures.push(...mapFailures(children, newGroup, `${label}.${group}`, { nested: true }));
	}
	return failures;
}

function mapFailures(oldMap, newMap, label, { nested = false, operationKey } = {}) {
	const failures = [];
	for (const key of Object.keys(oldMap)) {
		const name = baseName(key);
		const id = `${label}.${name}`;
		const candidates = variantsOf(newMap, name);
		if (candidates.length === 0) {
			if (!nested && RETIRED.includes(`${operationKey}.${name}`)) continue;
			failures.push(`AC3 ${id}: parameter was removed`);
			continue;
		}
		const results = candidates.map((candidate) => {
			const found = shapeFailures(oldMap[key], candidate, id);
			if (!nested && !oldMap[key].required && candidate.required && !NEW_REQUIRED_OK.includes(`${operationKey}.${name}`)) {
				found.push(`AC3 ${id}: required changed from false to true`);
			}
			return found;
		});
		if (!results.some((found) => found.length === 0)) failures.push(...results[0]);
	}
	return failures;
}

function reachable(showKey, values, oldMap, newMap) {
	const oldVariants = variantsOf(oldMap, showKey);
	if (oldVariants.length > 0) {
		if (oldVariants.some((variant) => !variant.options)) return true;
		return values.some((value) => oldVariants.some((variant) => variant.options.includes(value)));
	}
	const newVariants = variantsOf(newMap, showKey);
	return values.some((value) => newVariants.some((variant) => JSON.stringify(variant.default) === JSON.stringify(value)));
}

function newRequiredFailures(oldMap, newMap, label, operationKey) {
	const failures = [];
	for (const [key, shape] of Object.entries(newMap)) {
		const name = baseName(key);
		if (variantsOf(oldMap, name).length > 0 || !shape.required) continue;
		if (NEW_REQUIRED_OK.includes(`${operationKey}.${name}`)) continue;
		if (!isEmptyDefault(shape.default)) continue;
		const hidden = Object.entries(shape.show ?? {}).some(
			([showKey, values]) => !reachable(showKey, values, oldMap, newMap),
		);
		if (!hidden) {
			failures.push(`AC3 ${label}.${name}: new required parameter with an empty default is shown to 0.1.2 workflows`);
		}
	}
	return failures;
}

const asList = (value) => (Array.isArray(value) ? value : [value]);
const isPlainList = (list) => Array.isArray(list) && list.every((item) => item === null || typeof item !== 'object');

// n8n's displayParameter for plain value lists: every `show` key must hold one of its values and no `hide` key may.
// Condition objects (`_cnd`) are not evaluated and count as met.
function isDisplayed(shape, values) {
	for (const [key, allowed] of Object.entries(shape.show ?? {})) {
		if (isPlainList(allowed) && !asList(values[key]).some((value) => allowed.includes(value))) return false;
	}
	for (const [key, denied] of Object.entries(shape.hide ?? {})) {
		if (isPlainList(denied) && asList(values[key]).some((value) => denied.includes(value))) return false;
	}
	return true;
}

// The values a workflow holds: `assigned` selector values, every other parameter at its default. As in n8n, a
// parameter that is not displayed holds no value, so the second pass keeps only displayed parameters.
function resolveValues(map, assigned) {
	let values = {};
	for (let pass = 0; pass < 3; pass++) {
		const next = {};
		for (const [key, shape] of Object.entries(map)) {
			const name = baseName(key);
			if (name in next || (pass > 0 && !isDisplayed(shape, values))) continue;
			next[name] = name in assigned ? assigned[name] : shape.default;
		}
		values = next;
	}
	return values;
}

function displayedNames(map, values) {
	return new Set(
		Object.entries(map)
			.filter(([, shape]) => isDisplayed(shape, values))
			.map(([key]) => baseName(key)),
	);
}

// Every combination of the 0.1.2 values of the selectors (options and booleans of 0.1.2) that a display condition
// of this operation reads, in 0.1.2 or now. Parameters new in this build stay at their defaults.
function selectorAssignments(oldMap, newMap) {
	const keys = new Set();
	for (const shape of [...Object.values(oldMap), ...Object.values(newMap)]) {
		for (const key of [...Object.keys(shape.show ?? {}), ...Object.keys(shape.hide ?? {})]) keys.add(key);
	}
	let assignments = [{}];
	for (const key of keys) {
		const shape = variantsOf(oldMap, key)[0];
		if (!shape) continue;
		let choices;
		if (shape.type === 'boolean') choices = [true, false];
		else if (shape.type === 'options') choices = [...new Set([shape.default, ...(shape.options ?? [])])];
		else if (shape.type === 'multiOptions') choices = [shape.default, ...(shape.options ?? []).map((value) => [value])];
		else continue;
		assignments = assignments.flatMap((assignment) => choices.map((choice) => ({ ...assignment, [key]: choice })));
		if (assignments.length > 512) return [{}];
	}
	return assignments;
}

function displayFailures(oldMap, newMap, label, operationKey) {
	const failures = new Map();
	for (const assignment of selectorAssignments(oldMap, newMap)) {
		const before = displayedNames(oldMap, resolveValues(oldMap, assignment));
		const after = displayedNames(newMap, resolveValues(newMap, assignment));
		for (const name of before) {
			if (after.has(name) || failures.has(name) || RETIRED.includes(`${operationKey}.${name}`)) continue;
			if (variantsOf(newMap, name).length === 0) continue; // reported as removed
			const conditionKeys = Object.values(variantsOf(oldMap, name)).flatMap((shape) => [
				...Object.keys(shape.show ?? {}),
				...Object.keys(shape.hide ?? {}),
			]);
			const where = conditionKeys.length
				? [...new Set(conditionKeys)].map((key) => `${key}=${JSON.stringify(assignment[key] ?? null).replace(/^"|"$/g, '')}`).join(', ')
				: 'the 0.1.2 defaults hold';
			failures.set(name, `AC3 ${label}.${name}: no longer displayed when ${where} (displayed there in 0.1.2)`);
		}
	}
	return [...failures.values()];
}

/** Compares a compat record of the current build with the 0.1.2 baseline. */
export function checkCompat(baseline, current) {
	const failures = [];
	for (const [kind, entries] of [['nodes', baseline.nodes], ['credentials', baseline.credentials]]) {
		for (const [name, old] of Object.entries(entries ?? {})) {
			const now = current[kind]?.[name];
			if (!now) {
				failures.push(`AC3 ${kind} ${name} was removed`);
				continue;
			}
			if (old.resourceDefault !== now.resourceDefault) {
				failures.push(`AC3 ${name}: resource default changed from ${old.resourceDefault} to ${now.resourceDefault}`);
			}
			for (const resource of old.resources ?? []) {
				if (!(now.resources ?? []).includes(resource)) failures.push(`AC3 ${name}: resource "${resource}" was removed`);
			}
			for (const [resource, operations] of Object.entries(old.operations ?? {})) {
				if (old.operationDefaults?.[resource] !== now.operationDefaults?.[resource]) {
					failures.push(`AC3 ${name}.${resource}: operation default changed from ${old.operationDefaults?.[resource]} to ${now.operationDefaults?.[resource]}`);
				}
				for (const operation of operations) {
					if (!(now.operations?.[resource] ?? []).includes(operation)) {
						failures.push(`AC3 ${name}.${resource}: operation "${operation}" was removed`);
					}
				}
			}
			for (const [operationId, oldMap] of Object.entries(old.params ?? {})) {
				const newMap = now.params?.[operationId];
				if (!newMap) continue; // a removed operation is reported above
				const label = operationId === '_' ? name : `${name}:${operationId}`;
				const operationKey = `${name}:${operationId}`;
				failures.push(...mapFailures(oldMap, newMap, label, { operationKey }));
				failures.push(...newRequiredFailures(oldMap, newMap, label, operationKey));
				failures.push(...displayFailures(oldMap, newMap, label, operationKey));
			}
		}
	}
	return failures;
}

// ── CLI ──

/** Loads the shared webhook event constant from a build. */
export function loadEvents(distDir) {
	try {
		const mod = require(path.resolve(distDir, 'nodes/Firma/webhookEvents.js'));
		return Object.values(mod).find((value) => Array.isArray(value));
	} catch {
		return undefined;
	}
}

async function loadSpec(source) {
	if (/^https?:\/\//.test(source)) {
		const response = await fetch(source);
		if (!response.ok) throw new Error(`GET ${source} answered ${response.status}`);
		return response.json();
	}
	return JSON.parse(readFileSync(source, 'utf8'));
}

function option(argv, name, fallback) {
	const index = argv.indexOf(name);
	return index === -1 ? fallback : argv[index + 1];
}

async function main(argv) {
	const specSource = option(argv, '--spec', path.join(ROOT, 'test/openapi.json'));
	const distDir = option(argv, '--dist', path.join(ROOT, 'dist'));
	const compatFile = option(argv, '--compat', path.join(ROOT, 'test/compat-0.1.2.json'));

	const spec = await loadSpec(specSource);
	const dist = loadDist(distDir);
	const firma = dist.nodes.find((node) => node.name === 'firma');
	const trigger = dist.nodes.find((node) => node.name === 'firmaTrigger');
	const failures = checkApi({ firma, trigger, events: loadEvents(distDir), spec });
	if (!argv.includes('--skip-compat')) {
		failures.push(...checkCompat(JSON.parse(readFileSync(compatFile, 'utf8')), buildCompat(dist)));
	}

	const routes = nodeOperations(firma).flatMap(operationRoutes).length;
	if (failures.length > 0) {
		for (const failure of failures) console.error(`FAIL ${failure}`);
		console.error(`check-api: ${failures.length} failure(s) against ${spec.info?.version ?? 'unknown'} (${specSource})`);
		process.exit(1);
	}
	console.log(`check-api: OK, ${routes} routes, spec ${spec.info?.version ?? 'unknown'} (${specSource})`);
}

if (process.argv[1] && import.meta.url === pathToFileURL(path.resolve(process.argv[1])).href) {
	main(process.argv.slice(2)).catch((error) => {
		console.error(`check-api: ${error.message}`);
		process.exit(2);
	});
}
