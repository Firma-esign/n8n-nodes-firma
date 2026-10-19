import type { INodeProperties } from 'n8n-workflow';

import * as upload from './upload.operation';

export const operationSelector: INodeProperties = {
	displayName: 'Operation',
	name: 'operation',
	type: 'options',
	noDataExpression: true,
	displayOptions: {
		show: {
			resource: ['document'],
		},
	},
	options: [upload.description],
	default: 'upload',
};

export const fields: INodeProperties[] = [...upload.fields];
