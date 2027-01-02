import { ValidationError } from '../storage/errors.js';
import { validateRecordId } from '../storage/validation.js';

export function referenceFields(type) {
	if (type === 'template') return {
		kind: 'map', container: 'configuration', current: 'primaryMapId', previous: 'previousPrimaryMapId',
	};
	if (type === 'draft') return {
		kind: 'photo', container: 'fields', current: 'thumbnailMediaId', previous: 'previousThumbnailMediaId',
	};
	throw new ValidationError('INVALID_REFERENCE_TARGET', 'Choose a Garden draft or template.');
}

export function validatePreviousReference(row, type) {
	const { previous, current, container } = referenceFields(type);
	if (!Object.hasOwn(row, previous)) return;
	validateRecordId(row[previous], previous);
	if (row[container][current] !== null) {
		throw new ValidationError('REFERENCE_OCCUPIED', 'A selection cannot also have a pending recovery.', { field: previous });
	}
}

export function advanceReferenceRevision(row, time) {
	row.updatedAt = time > row.updatedAt ? time : new Date(Date.parse(row.updatedAt) + 1).toISOString();
}

// Only reclassification creates a recovery. Ordinary saves carry it through unrelated edits.
export function preserveDraftRecovery(draft, stored) {
	if (draft.kind !== 'garden') return draft;
	const saved = { ...draft };
	delete saved.previousThumbnailMediaId;
	if (stored?.previousThumbnailMediaId && saved.fields.thumbnailMediaId === null) {
		saved.previousThumbnailMediaId = stored.previousThumbnailMediaId;
	}
	return saved;
}

export function recoveryEligibility(type, row, image, readOnly) {
	const { kind, previous } = referenceFields(type);
	const mediaId = row[previous] ?? null;
	let reason = null;
	if (!mediaId) reason = 'no-reference';
	else if (readOnly) reason = 'read-only';
	else if (!image) reason = 'missing';
	else if (image.status !== 'active') reason = 'deleted';
	else if (image.kind !== kind) reason = 'wrong-kind';
	return { mediaId, reason, canRestore: !reason, canDismiss: Boolean(mediaId) && !readOnly };
}
