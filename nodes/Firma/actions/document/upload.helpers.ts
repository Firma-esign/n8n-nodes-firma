import type {
	IDataObject,
	IExecuteSingleFunctions,
	IHttpRequestOptions,
	IN8nHttpFullResponse,
	INodeExecutionData,
	JsonObject,
} from 'n8n-workflow';
import { NodeApiError, NodeOperationError } from 'n8n-workflow';

export const DOCUMENT_UPLOAD_MAX_BYTES = 50 * 1024 * 1024;

const DOCX_CONTENT_TYPE = 'application/vnd.openxmlformats-officedocument.wordprocessingml.document';

const FALLBACK_FILE_NAMES: Record<string, string> = {
	'application/pdf': 'document.pdf',
	[DOCX_CONTENT_TYPE]: 'document.docx',
};

/**
 * Reads the selected binary property for Document > Upload.
 * The content type is checked before the bytes are read, and the size comes from the buffer:
 * n8n's IBinaryData.fileSize is a human-readable string, while the API wants a number of bytes.
 */
async function readUploadSource(this: IExecuteSingleFunctions) {
	const binaryProperty = this.getNodeParameter('binaryProperty', 'data') as string;
	const binaryData = this.helpers.assertBinaryData(binaryProperty);

	const contentType = (binaryData.mimeType ?? '').split(';')[0].trim().toLowerCase();
	if (!(contentType in FALLBACK_FILE_NAMES)) {
		throw new NodeOperationError(
			this.getNode(),
			`The file in "${binaryProperty}" must be a PDF or DOCX document, not "${binaryData.mimeType}"`,
		);
	}

	const buffer = await this.helpers.getBinaryDataBuffer(binaryProperty);
	if (buffer.length === 0) {
		throw new NodeOperationError(this.getNode(), `The file in "${binaryProperty}" is empty`);
	}
	if (buffer.length > DOCUMENT_UPLOAD_MAX_BYTES) {
		throw new NodeOperationError(
			this.getNode(),
			`The file in "${binaryProperty}" is ${buffer.length} bytes; the upload limit is 50 MB (${DOCUMENT_UPLOAD_MAX_BYTES} bytes)`,
		);
	}

	const fileName =
		(this.getNodeParameter('fileName', '') as string).trim() ||
		(binaryData.fileName ?? '').trim() ||
		FALLBACK_FILE_NAMES[contentType];

	return { buffer, contentType, fileName };
}

/**
 * preSend for Document > Upload: builds the POST /documents body from the binary.
 */
export async function prepareDocumentUpload(
	this: IExecuteSingleFunctions,
	requestOptions: IHttpRequestOptions,
): Promise<IHttpRequestOptions> {
	const { buffer, contentType, fileName } = await readUploadSource.call(this);

	requestOptions.body = {
		file_name: fileName,
		file_size: buffer.length,
		content_type: contentType,
	};
	return requestOptions;
}

/**
 * postReceive for Document > Upload: PUTs the raw bytes to the returned signed storage URL.
 * The plain helper is used on purpose: the Firma Authorization and X-API-Version headers must not
 * reach storage (the URL carries its own token). Only document_id and expires_in are returned.
 */
export async function uploadDocumentBytes(
	this: IExecuteSingleFunctions,
	items: INodeExecutionData[],
	response: IN8nHttpFullResponse,
): Promise<INodeExecutionData[]> {
	const body = (
		typeof response.body === 'string' ? JSON.parse(response.body) : response.body
	) as IDataObject;
	const uploadUrl = body?.upload_url;
	if (typeof uploadUrl !== 'string' || !uploadUrl) {
		throw new NodeApiError(this.getNode(), body as JsonObject, {
			message: 'The upload response did not contain an upload URL',
		});
	}

	const { buffer, contentType } = await readUploadSource.call(this);

	try {
		await this.helpers.httpRequest({
			method: 'PUT',
			url: uploadUrl,
			body: buffer,
			headers: { 'Content-Type': contentType },
			json: false,
		});
	} catch (error) {
		// Never echo the request: the signed URL carries the upload token.
		const httpCode = (error as JsonObject).httpCode ?? (error as JsonObject).statusCode;
		throw new NodeApiError(
			this.getNode(),
			{ message: 'Uploading the document to storage failed' } as JsonObject,
			{
				message: 'Uploading the document to storage failed',
				description: `Document ${String(body.document_id)} was created but its file could not be stored. Run the upload again.`,
				httpCode: httpCode === undefined ? undefined : String(httpCode),
			},
		);
	}

	const json: IDataObject = { document_id: body.document_id, expires_in: body.expires_in };
	return items.length ? items.map((item) => ({ ...item, json })) : [{ json }];
}
