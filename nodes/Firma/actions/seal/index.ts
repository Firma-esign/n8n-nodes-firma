import type { INodeProperties } from 'n8n-workflow';

import * as list from './list.operation';
import * as get from './get.operation';
import * as getImage from './getImage.operation';
import * as getAccessLog from './getAccessLog.operation';
import * as getApplications from './getApplications.operation';
import * as revoke from './revoke.operation';

export const operationSelector: INodeProperties = {
	displayName: 'Operation',
	name: 'operation',
	type: 'options',
	noDataExpression: true,
	displayOptions: {
		show: {
			resource: ['seal'],
		},
	},
	options: [
		list.description,
		get.description,
		getImage.description,
		getAccessLog.description,
		getApplications.description,
		revoke.description,
	],
	default: 'list',
};

export const fields: INodeProperties[] = [
	...list.fields,
	...get.fields,
	...getImage.fields,
	...getAccessLog.fields,
	...getApplications.fields,
	...revoke.fields,
];
