import { validatePreviousReference } from '../services/mediaReference.js';
import { ValidationError } from './errors.js';
import { GARDEN_EDITABLE_FIELDS, GARDEN_STATUSES } from './gardenValidation.js';
import { validateRecordId, validateUtcTimestamp } from './validation.js';

const GARDEN_DRAFT_FIELDS = Object.freeze([
	'name', 'subtitle', 'icon', 'color', 'thumbnailMediaId', 'description', 'locationId', 'typeIds', 'startDate', 'endDate',
	'status', 'isClosed', 'saveAsTemplate',
]);
export const GARDEN_DRAFT_CONTEXT_FIELDS = Object.freeze([
	'sourceTemplateId', 'preferredEditor', 'currentStepId',
]);

function validateGardenDraftFields(fields, editing = false) {
	const keys = editing ? GARDEN_EDITABLE_FIELDS : GARDEN_DRAFT_FIELDS;
	if (!fields || Object.getPrototypeOf(fields) !== Object.prototype) {
		throw new ValidationError('INVALID_GARDEN_DRAFT_FIELDS', 'Garden draft fields are required.', { field: 'fields' });
	}
	const unsupported = Object.keys(fields).find((field) => !keys.includes(field));
	if (unsupported || keys.some((field) => !Object.hasOwn(fields, field))) {
		throw new ValidationError('INVALID_GARDEN_DRAFT_FIELDS', 'Garden draft fields do not match the form.', { field: unsupported ?? 'fields' });
	}
	for (const field of ['name', 'subtitle', 'description', 'locationId', 'startDate', 'endDate', ...(editing ? ['notes'] : [])]) {
		if (typeof fields[field] !== 'string') {
			throw new ValidationError('INVALID_GARDEN_DRAFT_FIELD', `${field} must be text.`, { field });
		}
	}
	if (fields.thumbnailMediaId !== null) validateRecordId(fields.thumbnailMediaId, 'thumbnailMediaId');
	if (!editing && !GARDEN_STATUSES.includes(fields.status)) {
		throw new ValidationError('INVALID_GARDEN_DRAFT_FIELD', 'Garden draft status must be a supported Garden status.', { field: 'status' });
	}
	if (!Array.isArray(fields.typeIds) || Array.from(fields.typeIds).some((id) => typeof id !== 'string')) {
		throw new ValidationError('INVALID_GARDEN_DRAFT_FIELD', 'Garden draft typeIds must be an array of strings.', { field: 'typeIds' });
	}
	for (const field of ['icon', 'color']) {
		if (fields[field] !== null && typeof fields[field] !== 'string') {
			throw new ValidationError('INVALID_GARDEN_DRAFT_FIELD', `${field} must be text or null.`, { field });
		}
	}
	if (editing) return;
	for (const field of ['isClosed', 'saveAsTemplate']) {
		if (typeof fields[field] !== 'boolean') {
			throw new ValidationError('INVALID_GARDEN_DRAFT_FIELD', `${field} must be a boolean.`, { field });
		}
	}
}

export function validateDraftRecord(draft) {
	if (!draft || Object.getPrototypeOf(draft) !== Object.prototype) {
		throw new ValidationError('INVALID_DRAFT', 'A draft record is required.');
	}
	if (!['note', 'garden'].includes(draft.kind)) {
		throw new ValidationError('INVALID_DRAFT_KIND', 'Draft kind is required.', { field: 'kind' });
	}
	const allowed = new Set([
		'id', 'kind', 'subjectId', 'isNew', 'createdAt', 'updatedAt',
		...(draft.kind === 'garden' ? ['fields', 'previousThumbnailMediaId', ...(draft.isNew ? GARDEN_DRAFT_CONTEXT_FIELDS : ['baseUpdatedAt'])] : ['text', 'gardenId']),
	]);
	const unsupported = Object.keys(draft).find((field) => !allowed.has(field));
	if (unsupported) {
		throw new ValidationError('UNSUPPORTED_DRAFT_FIELD', `${unsupported} is not supported for this draft.`, { field: unsupported });
	}

	validateRecordId(draft.id, 'draftId');
	if (draft.subjectId !== null) {
		validateRecordId(draft.subjectId, 'subjectId');
	}
	if (typeof draft.isNew !== 'boolean' || draft.isNew !== (draft.subjectId === null)) {
		throw new ValidationError('INVALID_DRAFT_IDENTITY', 'Draft identity is inconsistent.');
	}
	if (draft.kind === 'note') {
		if (typeof draft.text !== 'string' || Object.hasOwn(draft, 'fields')) {
			throw new ValidationError('INVALID_DRAFT_TEXT', 'Note draft text must be a string.', { field: 'text' });
		}
		if (!Object.hasOwn(draft, 'gardenId')) {
			throw new ValidationError('INVALID_NOTE_DRAFT_GARDEN', 'Note draft gardenId is required.', { field: 'gardenId' });
		}
		if (draft.gardenId !== null) {
			validateRecordId(draft.gardenId, 'gardenId');
		}
	} else if (!draft.isNew) {
		validateUtcTimestamp(draft.baseUpdatedAt, 'baseUpdatedAt');
		validateGardenDraftFields(draft.fields, true);
	} else {
		validateGardenDraftFields(draft.fields);
		if (!Object.hasOwn(draft, 'sourceTemplateId')) {
			throw new ValidationError('INVALID_GARDEN_DRAFT_CONTEXT', 'Garden draft sourceTemplateId is required.', { field: 'sourceTemplateId' });
		}
		if (draft.sourceTemplateId !== null) {
			validateRecordId(draft.sourceTemplateId, 'sourceTemplateId');
		}
		if (!Object.hasOwn(draft, 'preferredEditor')) {
			throw new ValidationError('INVALID_GARDEN_DRAFT_CONTEXT', 'Garden draft preferredEditor is required.', { field: 'preferredEditor' });
		}
		if (!['quickstart', 'wizard', 'advanced'].includes(draft.preferredEditor)) {
			throw new ValidationError('INVALID_GARDEN_DRAFT_EDITOR', 'Garden draft editor must be quickstart, wizard, or advanced.', { field: 'preferredEditor' });
		}
		if (!Object.hasOwn(draft, 'currentStepId')) {
			throw new ValidationError('INVALID_GARDEN_DRAFT_CONTEXT', 'Garden draft currentStepId is required.', { field: 'currentStepId' });
		}
		if (draft.preferredEditor === 'wizard') {
			if (typeof draft.currentStepId !== 'string' || draft.currentStepId.trim() === '') {
				throw new ValidationError('INVALID_GARDEN_DRAFT_STEP', 'Wizard drafts require a stable current step ID.', { field: 'currentStepId' });
			}
		} else if (draft.currentStepId !== null) {
			throw new ValidationError('INVALID_GARDEN_DRAFT_STEP', 'Quick Start and Advanced drafts cannot retain a Wizard step ID.', { field: 'currentStepId' });
		}
	}
	if (draft.kind === 'garden') validatePreviousReference(draft, 'draft');
	for (const field of ['createdAt', 'updatedAt']) {
		validateUtcTimestamp(draft[field], field);
	}
}
