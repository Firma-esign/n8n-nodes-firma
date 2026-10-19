// Offline body tests for the T-B helpers (AC5): Document > Upload and the D8 document update.
// Run after `npm run build`; the helpers are loaded from dist/.
import { test } from 'node:test';
import assert from 'node:assert/strict';
import { createRequire } from 'node:module';

const require = createRequire(import.meta.url);
const { NodeApiError, NodeOperationError } = require('n8n-workflow');
const { prepareDocumentUpload, uploadDocumentBytes } = require('../dist/nodes/Firma/actions/document/upload.helpers.js');
const { buildDocumentUpdateBody } = require('../dist/nodes/Firma/actions/document/documentSet.helpers.js');

const PDF = 'application/pdf';
const DOCX = 'application/vnd.openxmlformats-officedocument.wordprocessingml.document';
const MAX_BYTES = 50 * 1024 * 1024;

function stub({ params = {}, binary = {}, buffer = Buffer.from('%PDF-1.7 test'), httpRequest } = {}) {
	const calls = { getBinaryDataBuffer: 0, httpRequest: [], authenticated: 0 };
	const ctx = {
		getNodeParameter(name, fallback) {
			return name in params ? params[name] : fallback;
		},
		getNode() {
			return { name: 'Firma', type: 'n8n-nodes-firma.firma', typeVersion: 1, position: [0, 0], parameters: {} };
		},
		helpers: {
			assertBinaryData(property) {
				assert.equal(property, params.binaryProperty ?? 'data');
				return { data: '', mimeType: PDF, ...binary };
			},
			async getBinaryDataBuffer(property) {
				assert.equal(property, params.binaryProperty ?? 'data');
				calls.getBinaryDataBuffer++;
				return buffer;
			},
			async httpRequest(options) {
				calls.httpRequest.push(options);
				if (httpRequest) return httpRequest(options);
				return '';
			},
			async httpRequestWithAuthentication() {
				calls.authenticated++;
				throw new Error('the authenticated helper must not be used for the storage upload');
			},
		},
	};
	return { ctx, calls };
}

test('upload preSend sends file_name, a numeric file_size from the buffer and content_type', async () => {
	const buffer = Buffer.from('%PDF-1.7 twelve');
	const { ctx, calls } = stub({
		params: { binaryProperty: 'data', fileName: '' },
		binary: { mimeType: PDF, fileName: 'contract.pdf', fileSize: '15 B' },
		buffer,
	});
	const out = await prepareDocumentUpload.call(ctx, { method: 'POST', url: '/documents' });
	assert.deepEqual(out.body, { file_name: 'contract.pdf', file_size: buffer.length, content_type: PDF });
	assert.equal(typeof out.body.file_size, 'number');
	assert.equal(calls.getBinaryDataBuffer, 1);
	assert.equal(calls.httpRequest.length, 0);
});

test('upload preSend: the File Name parameter wins over the binary file name', async () => {
	const { ctx } = stub({
		params: { binaryProperty: 'doc', fileName: 'Offer Letter.pdf' },
		binary: { mimeType: PDF, fileName: 'upload.pdf' },
	});
	const out = await prepareDocumentUpload.call(ctx, { method: 'POST', url: '/documents' });
	assert.equal(out.body.file_name, 'Offer Letter.pdf');
});

test('upload preSend: name falls back to document.pdf / document.docx by type', async () => {
	const pdf = stub({ binary: { mimeType: PDF } });
	assert.equal((await prepareDocumentUpload.call(pdf.ctx, {})).body.file_name, 'document.pdf');

	const docx = stub({ binary: { mimeType: DOCX, fileName: '' } });
	const out = await prepareDocumentUpload.call(docx.ctx, {});
	assert.deepEqual(out.body, { file_name: 'document.docx', file_size: 13, content_type: DOCX });
});

test('upload preSend accepts a content type carrying parameters and sends the bare type', async () => {
	const { ctx } = stub({ binary: { mimeType: 'Application/PDF; charset=binary', fileName: 'a.pdf' } });
	const out = await prepareDocumentUpload.call(ctx, {});
	assert.equal(out.body.content_type, PDF);
});

test('upload preSend refuses any other content type before any request', async () => {
	for (const mimeType of ['image/png', 'application/msword', 'application/octet-stream', 'text/plain']) {
		const { ctx, calls } = stub({ binary: { mimeType, fileName: 'x' } });
		await assert.rejects(prepareDocumentUpload.call(ctx, {}), (error) => {
			assert.ok(error instanceof NodeOperationError, `${mimeType}: expected NodeOperationError`);
			assert.match(error.message, /PDF or DOCX/);
			return true;
		});
		assert.equal(calls.getBinaryDataBuffer, 0, `${mimeType}: the binary must not be read`);
		assert.equal(calls.httpRequest.length, 0);
	}
});

test('upload preSend refuses a file over 50 MB and an empty file; exactly 50 MB passes', async () => {
	const over = stub({ buffer: Buffer.alloc(MAX_BYTES + 1) });
	await assert.rejects(prepareDocumentUpload.call(over.ctx, {}), (error) => {
		assert.ok(error instanceof NodeOperationError);
		assert.match(error.message, /50 MB/);
		return true;
	});

	const empty = stub({ buffer: Buffer.alloc(0) });
	await assert.rejects(prepareDocumentUpload.call(empty.ctx, {}), NodeOperationError);

	const atLimit = stub({ buffer: Buffer.alloc(MAX_BYTES) });
	const out = await prepareDocumentUpload.call(atLimit.ctx, {});
	assert.equal(out.body.file_size, MAX_BYTES);
});

const uploadResponse = {
	statusCode: 201,
	headers: {},
	body: {
		document_id: 'c251c2c0-a184-4f8c-8e65-be433e6a714a',
		upload_url: 'https://storage.example/object/upload/sign/signing-request-documents/uploads/x?token=SECRET',
		upload_token: 'SECRET',
		expires_in: 3600,
	},
};

test('upload postReceive PUTs the raw bytes unauthenticated and outputs only document_id and expires_in', async () => {
	const buffer = Buffer.from('PK\u0003\u0004 docx bytes');
	const { ctx, calls } = stub({ params: { binaryProperty: 'data' }, binary: { mimeType: DOCX, fileName: 'a.docx' }, buffer });
	const items = [{ json: uploadResponse.body, pairedItem: { item: 0 } }];
	const out = await uploadDocumentBytes.call(ctx, items, uploadResponse);

	assert.equal(calls.authenticated, 0);
	assert.equal(calls.httpRequest.length, 1);
	const request = calls.httpRequest[0];
	assert.equal(request.method, 'PUT');
	assert.equal(request.url, uploadResponse.body.upload_url);
	assert.ok(Buffer.isBuffer(request.body));
	assert.ok(request.body.equals(buffer));
	assert.deepEqual(request.headers, { 'Content-Type': DOCX });
	assert.equal(request.json, false);
	assert.equal(request.baseURL, undefined);

	assert.deepEqual(out, [
		{ json: { document_id: uploadResponse.body.document_id, expires_in: 3600 }, pairedItem: { item: 0 } },
	]);
});

test('upload postReceive turns a storage failure into NodeApiError without the upload token', async () => {
	const { ctx } = stub({
		httpRequest: () => {
			const error = new Error(`Request failed: ${uploadResponse.body.upload_url}`);
			error.httpCode = '400';
			throw error;
		},
	});
	await assert.rejects(uploadDocumentBytes.call(ctx, [{ json: uploadResponse.body }], uploadResponse), (error) => {
		assert.ok(error instanceof NodeApiError);
		assert.doesNotMatch(`${error.message} ${error.description ?? ''}`, /SECRET/);
		return true;
	});
});

test('upload postReceive refuses a response without upload_url', async () => {
	const { ctx, calls } = stub();
	const response = { statusCode: 201, headers: {}, body: { document_id: 'x', expires_in: 3600 } };
	await assert.rejects(uploadDocumentBytes.call(ctx, [{ json: response.body }], response), NodeApiError);
	assert.equal(calls.httpRequest.length, 0);
});

test('document update sends exactly one of document_id and label', async () => {
	const replace = stub({ params: { replacementDocumentId: ' 7f1c ', label: '' } });
	assert.deepEqual((await buildDocumentUpdateBody.call(replace.ctx, { body: {} })).body, { document_id: '7f1c' });

	const rename = stub({ params: { replacementDocumentId: '', label: 'Annex A' } });
	assert.deepEqual((await buildDocumentUpdateBody.call(rename.ctx, {})).body, { label: 'Annex A' });

	for (const params of [
		{ replacementDocumentId: 'abc', label: 'Annex A' },
		{ replacementDocumentId: '', label: '' },
		{},
	]) {
		const { ctx } = stub({ params });
		await assert.rejects(buildDocumentUpdateBody.call(ctx, {}), (error) => {
			assert.ok(error instanceof NodeOperationError);
			assert.match(error.message, /exactly one/i);
			return true;
		});
	}
});
