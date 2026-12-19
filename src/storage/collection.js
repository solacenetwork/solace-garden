import { createUUID } from '../utils/uuid.js';
import { ValidationError } from './errors.js';
import { validateRecordId } from './validation.js';

export function createCollection() {
	return { id: 'main', collectionId: createUUID(), collectionName: 'My Garden' };
}

export function validateName(value, field) {
	if (typeof value !== 'string' || !value.trim() || value !== value.trim()) {
		throw new ValidationError('INVALID_NAME', `${field} must be a nonempty trimmed string.`, { field });
	}
}

export function validateCollectionIdentity({ collectionId, collectionName }) {
	validateRecordId(collectionId, 'collectionId');
	validateName(collectionName, 'collectionName');
}

export function validateCollectionRecord(record) {
	if (!record || Object.getPrototypeOf(record) !== Object.prototype || record.id !== 'main' ||
		Object.keys(record).length !== 3 || !Object.hasOwn(record, 'collectionId') ||
		!Object.hasOwn(record, 'collectionName')) {
		throw new ValidationError('INVALID_COLLECTION', 'Expected the main collection record.');
	}
	validateCollectionIdentity(record);
}
