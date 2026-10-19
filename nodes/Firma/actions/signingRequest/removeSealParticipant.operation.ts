import type { INodeProperties, INodePropertyOptions } from 'n8n-workflow';

export const description: INodePropertyOptions = {
	name: 'Remove Seal Participant',
	value: 'removeSealParticipant',
	description: 'Remove a seal participant and the fields it owns from a signing request that has not been sent',
	action: 'Remove a seal participant',
	routing: {
		request: {
			method: 'DELETE',
			url: '=/signing-requests/{{$parameter.signingRequestId}}/seal-participants/{{$parameter.sealParticipantId}}',
		},
	},
};

export const fields: INodeProperties[] = [
	{
		displayName: 'Signing Request ID',
		name: 'signingRequestId',
		type: 'string',
		required: true,
		default: '',
		displayOptions: {
			show: {
				resource: ['signingRequest'],
				operation: ['removeSealParticipant'],
			},
		},
	},
	{
		displayName: 'Seal Participant ID',
		name: 'sealParticipantId',
		type: 'string',
		required: true,
		default: '',
		displayOptions: {
			show: {
				resource: ['signingRequest'],
				operation: ['removeSealParticipant'],
			},
		},
		description:
			'The ID of the seal participant to remove. After send a seal participant can no longer be removed.',
	},
];
