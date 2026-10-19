#!/usr/bin/env node
// Extracts the saved-workflow contract of a BUILT n8n-nodes-firma (the `dist/` directory): every resource and
// operation value, and per operation every parameter name with its type, required flag, default, option values and
// the same for collection / fixedCollection children. scripts/check-api.mjs compares the current build with the
// snapshot this script wrote from the 0.1.2 build (test/compat-0.1.2.json).
//
// Usage: node scripts/gen-compat.mjs <dist dir> [--out <file>]   (prints the JSON when --out is absent)
// Reproduce the 0.1.2 fixture: check out tag v0.1.2, `npm ci && npm run build`, then run this on its dist/.

import { writeFileSync } from 'node:fs';
import { createRequire } from 'node:module';
import path from 'node:path';
import { pathToFileURL } from 'node:url';

const require = createRequire(import.meta.url);

const NODE_FILES = ['nodes/Firma/Firma.node.js', 'nodes/Firma/FirmaTrigger.node.js'];
const CREDENTIAL_FILES = ['credentials/FirmaApi.credentials.js'];

/** Loads the built node and credential classes from a dist directory. */
export function loadDist(distDir) {
	const instantiate = (file) => {
		const mod = require(path.resolve(distDir, file));
		return Object.values(mod)
			.filter((value) => typeof value === 'function')
			.map((Ctor) => new Ctor());
	};
	return {
		nodes: NODE_FILES.flatMap(instantiate).map((node) => node.description),
		credentials: CREDENTIAL_FILES.flatMap(instantiate),
	};
}

/** Whether a parameter is displayed for the given resource and operation (ignores other conditions). */
export function appliesTo(parameter, resource, operation) {
	const show = parameter.displayOptions?.show ?? {};
	const hide = parameter.displayOptions?.hide ?? {};
	if (resource !== undefined) {
		if (show.resource && !show.resource.includes(resource)) return false;
		if (hide.resource?.includes(resource)) return false;
	}
	if (operation !== undefined) {
		if (show.operation && !show.operation.includes(operation)) return false;
		if (hide.operation?.includes(operation)) return false;
	}
	return true;
}

function shapeOf(parameter) {
	const shape = {
		type: parameter.type,
		required: parameter.required === true,
		default: parameter.default === undefined ? null : parameter.default,
	};
	// Display conditions besides resource/operation, so check-api can tell whether a new required parameter is
	// reachable from a 0.1.2 workflow and whether a 0.1.2 parameter is still displayed where it was. The conditions
	// themselves may change.
	for (const kind of ['show', 'hide']) {
		const conditions = Object.fromEntries(
			Object.entries(parameter.displayOptions?.[kind] ?? {}).filter(
				([key]) => key !== 'resource' && key !== 'operation' && !key.startsWith('@'),
			),
		);
		if (Object.keys(conditions).length > 0) shape[kind] = conditions;
	}
	if (Array.isArray(parameter.options)) {
		if (parameter.type === 'options' || parameter.type === 'multiOptions') {
			shape.options = parameter.options.map((option) => option.value);
		} else if (parameter.type === 'collection') {
			shape.children = shapeMap(parameter.options);
		} else if (parameter.type === 'fixedCollection') {
			shape.groups = Object.fromEntries(
				parameter.options.map((group) => [group.name, shapeMap(group.values ?? [])]),
			);
		}
	}
	return shape;
}

// Parameters sharing a name on one operation (shown under different conditions) are kept as numbered variants.
function shapeMap(parameters) {
	const map = {};
	for (const parameter of parameters) {
		let key = parameter.name;
		for (let n = 2; key in map; n++) key = `${parameter.name}#${n}`;
		map[key] = shapeOf(parameter);
	}
	return map;
}

/** The compat record of one node description. */
export function nodeCompat(description) {
	const properties = description.properties;
	const resourceProperty = properties.find((p) => p.name === 'resource');
	if (!resourceProperty) {
		return { params: { _: shapeMap(properties) } };
	}
	const record = {
		resourceDefault: resourceProperty.default,
		resources: resourceProperty.options.map((option) => option.value),
		operationDefaults: {},
		operations: {},
		params: {},
	};
	const operationSelectors = properties.filter((p) => p.name === 'operation');
	const fields = properties.filter((p) => p.name !== 'resource' && p.name !== 'operation');
	for (const resource of record.resources) {
		const selector = operationSelectors.find((p) => appliesTo(p, resource, undefined));
		if (!selector) continue;
		record.operationDefaults[resource] = selector.default;
		record.operations[resource] = selector.options.map((option) => option.value);
		for (const operation of record.operations[resource]) {
			record.params[`${resource}.${operation}`] = shapeMap(
				fields.filter((p) => appliesTo(p, resource, operation)),
			);
		}
	}
	return record;
}

/** The compat record of a whole build: nodes keyed by node name, credentials keyed by credential name. */
export function buildCompat({ nodes, credentials }) {
	return {
		nodes: Object.fromEntries(nodes.map((description) => [description.name, nodeCompat(description)])),
		credentials: Object.fromEntries(
			credentials.map((credential) => [credential.name, { params: { _: shapeMap(credential.properties) } }]),
		),
	};
}

function main(argv) {
	const outIndex = argv.indexOf('--out');
	const out = outIndex === -1 ? undefined : argv[outIndex + 1];
	const distDir = argv.find((arg, i) => !arg.startsWith('--') && (outIndex === -1 || i !== outIndex + 1));
	if (!distDir || (outIndex !== -1 && !out)) {
		console.error('Usage: node scripts/gen-compat.mjs <dist dir> [--out <file>]');
		process.exit(2);
	}
	const json = `${JSON.stringify(buildCompat(loadDist(distDir)), null, '\t')}\n`;
	if (out) writeFileSync(out, json);
	else process.stdout.write(json);
}

if (process.argv[1] && import.meta.url === pathToFileURL(path.resolve(process.argv[1])).href) {
	main(process.argv.slice(2));
}
