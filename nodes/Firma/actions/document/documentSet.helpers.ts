import type { IExecuteSingleFunctions, IHttpRequestOptions } from 'n8n-workflow';
import { NodeOperationError } from 'n8n-workflow';

/**
 * preSend for the signing request and template Update Document operations.
 * The API takes exactly one of document_id (replace) and label (rename); both or neither answers 400,
 * so the node refuses before sending.
 */
export async function buildDocumentUpdateBody(
	this: IExecuteSingleFunctions,
	requestOptions: IHttpRequestOptions,
): Promise<IHttpRequestOptions> {
	const replacementDocumentId = (this.getNodeParameter('replacementDocumentId', '') as string).trim();
	const label = (this.getNodeParameter('label', '') as string).trim();

	if (!replacementDocumentId === !label) {
		throw new NodeOperationError(
			this.getNode(),
			'Set exactly one of Replacement Document ID (replace the file) and Label (rename)',
		);
	}

	requestOptions.body = replacementDocumentId ? { document_id: replacementDocumentId } : { label };
	return requestOptions;
}
