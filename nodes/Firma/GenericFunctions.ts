import type {
	IDataObject,
	IExecuteSingleFunctions,
	IHttpRequestOptions,
	IN8nRequestOperations,
} from 'n8n-workflow';
import { NodeOperationError } from 'n8n-workflow';

const MAX_DOCUMENT_IDS = 20;

/**
 * Page-based pagination for Firma list endpoints.
 * Envelope: { results: [...], pagination: { current_page, page_size, total_count, total_pages } }
 * The page_size param is left untouched so it stays consistent across pages.
 */
export const firmaPagination: IN8nRequestOperations = {
	pagination: {
		type: 'generic',
		properties: {
			continue:
				'={{ !!$response.body?.pagination && $response.body.pagination.current_page < $response.body.pagination.total_pages }}',
			request: {
				qs: {
					page: '={{ $response.body?.pagination?.current_page ? $response.body.pagination.current_page + 1 : 1 }}',
				},
			},
		},
	},
};

/**
 * Assembles request-body parts that declarative field routing cannot express:
 * - document: base64 of the selected binary property (when the operation uploads a file)
 * - document_ids: the comma-separated upload ids split into an array (document source "documentIds")
 * - recipients: cleaned fixedCollection values (empty strings and order 0 dropped)
 * - seal_participants: cleaned fixedCollection values, or [] when "Create Without Template Seals" is on
 * - settings: collection values passed through as the settings object
 * Parameters absent on the current operation are skipped via fallback values.
 * Invalid combinations throw before the binary is read or any request is sent.
 */
export async function buildRequestBody(
	this: IExecuteSingleFunctions,
	requestOptions: IHttpRequestOptions,
): Promise<IHttpRequestOptions> {
	const body = (requestOptions.body ?? {}) as IDataObject;

	const sealParticipants = this.getNodeParameter(
		'sealParticipants.sealParticipantValues',
		[],
	) as IDataObject[];
	const withoutTemplateSeals = this.getNodeParameter('withoutTemplateSeals', false) as boolean;
	if (withoutTemplateSeals && sealParticipants.length) {
		throw new NodeOperationError(
			this.getNode(),
			'Set either "Create Without Template Seals" or Seal Participants, not both',
		);
	}

	const documentSource = this.getNodeParameter('documentSource', '') as string;
	if (documentSource === 'documentIds') {
		const documentIds = (this.getNodeParameter('documentIds', '') as string)
			.split(',')
			.map((id) => id.trim())
			.filter((id) => id !== '');
		if (documentIds.length < 1 || documentIds.length > MAX_DOCUMENT_IDS) {
			throw new NodeOperationError(
				this.getNode(),
				`Uploaded Document IDs must list between 1 and ${MAX_DOCUMENT_IDS} upload IDs (got ${documentIds.length})`,
			);
		}
		body.document_ids = documentIds;
	}

	const binaryProperty = this.getNodeParameter('binaryProperty', '') as string;
	if (binaryProperty && (documentSource === 'binary' || documentSource === '')) {
		const buffer = await this.helpers.getBinaryDataBuffer(binaryProperty);
		body.document = buffer.toString('base64');
	}

	const recipients = this.getNodeParameter('recipients.recipientValues', []) as IDataObject[];
	if (recipients.length) {
		body.recipients = recipients.map((recipient) => {
			const cleaned: IDataObject = {};
			for (const [key, value] of Object.entries(recipient)) {
				if (value === '' || value === undefined || value === null) continue;
				if (key === 'order' && value === 0) continue;
				cleaned[key] = value;
			}
			return cleaned;
		});
	}

	if (withoutTemplateSeals) {
		body.seal_participants = [];
	} else if (sealParticipants.length) {
		body.seal_participants = sealParticipants.map((participant) => {
			const cleaned: IDataObject = {};
			for (const [key, value] of Object.entries(participant)) {
				if (value === '' || value === undefined || value === null) continue;
				cleaned[key] = value;
			}
			return cleaned;
		});
	}

	const settings = this.getNodeParameter('settings', {}) as IDataObject;
	if (Object.keys(settings).length) {
		body.settings = settings;
	}

	requestOptions.body = body;
	return requestOptions;
}
