import { sha256 } from '@noble/hashes/sha2.js';
import { bytesToHex } from '@noble/hashes/utils.js';
import { ValidationError } from './errors.js';
import { validateRecordId, validateUtcTimestamp } from './validation.js';

function invalid(field, message) {
	throw new ValidationError('INVALID_MEDIA_FIELD', message, { field });
}

function validateFields(record, required, optional = []) {
	if (!record || typeof record !== 'object' || Object.getPrototypeOf(record) !== Object.prototype) {
		invalid('record', 'Expected a plain record.');
	}
	for (const field of required) {
		if (!Object.hasOwn(record, field)) invalid(field, 'Required field is missing.');
	}
	for (const field of Object.keys(record)) {
		if (!required.includes(field) && !optional.includes(field)) invalid(field, 'Unsupported field.');
	}
	validateRecordId(record.id);
	for (const field of ['createdAt', 'updatedAt', 'importedAt']) {
		if (required.includes(field)) validateUtcTimestamp(record[field], field);
	}
}

export function photoYear(photoDate) {
	if (typeof photoDate !== 'string' || !/^\d{4}-\d{2}-\d{2}$/.test(photoDate) ||
		!Number.isFinite(Date.parse(photoDate)) || new Date(photoDate).toISOString().slice(0, 10) !== photoDate) {
		invalid('photoDate', 'Expected a real YYYY-MM-DD date.');
	}
	return Number(photoDate.slice(0, 4));
}

// Defaults belong to creation only. Archive validation never fills missing fields.
export function createPhotoMetadata(fields) {
	const record = {
		kind: 'photo', tagIds: [], photoTime: null, status: 'active', deletedAt: null,
		...fields, year: photoYear(fields.photoDate),
	};
	validateMediaRecord(record);
	return record;
}

export function validateMediaRecord(record) {
	validateFields(record, [
		'id', 'kind', 'tagIds', 'photoDate', 'photoTime', 'photoDateSource', 'year', 'contentHash',
		'status', 'deletedAt', 'createdAt', 'importedAt', 'updatedAt',
	], ['title', 'description', 'originalFilename', 'originalWidth', 'originalHeight', 'originalSize']);
	if (!['photo', 'map'].includes(record.kind)) invalid('kind', 'Expected photo or map metadata.');
	for (const field of ['title', 'description', 'originalFilename']) {
		if (Object.hasOwn(record, field) && record[field] !== null && typeof record[field] !== 'string') {
			invalid(field, 'Expected text or null.');
		}
	}
	for (const field of ['originalWidth', 'originalHeight', 'originalSize']) {
		if (Object.hasOwn(record, field) && record[field] !== null &&
			(!Number.isSafeInteger(record[field]) || record[field] <= 0)) invalid(field, 'Expected a positive integer.');
	}
	if (record.year !== photoYear(record.photoDate)) invalid('year', 'Year must match the photo date.');
	if (record.photoTime !== null && (typeof record.photoTime !== 'string' ||
		!/^([01]\d|2[0-3]):[0-5]\d:[0-5]\d$/.test(record.photoTime))) {
		invalid('photoTime', 'Expected local HH:mm:ss or null.');
	}
	if (!['exif', 'file', 'import', 'manual'].includes(record.photoDateSource)) {
		invalid('photoDateSource', 'Unknown photo date source.');
	}
	if (typeof record.contentHash !== 'string' || !/^[0-9a-f]{64}$/.test(record.contentHash)) {
		invalid('contentHash', 'Expected lowercase SHA-256 hexadecimal.');
	}
	if (!Array.isArray(record.tagIds) || new Set(record.tagIds).size !== record.tagIds.length) {
		invalid('tagIds', 'Expected distinct tag IDs.');
	}
	for (const id of record.tagIds) validateRecordId(id, 'tagIds');
	if (record.status === 'deleted') validateUtcTimestamp(record.deletedAt, 'deletedAt');
	else if (record.status !== 'active') invalid('status', 'Unknown media status.');
	else if (record.deletedAt !== null) invalid('deletedAt', 'Active photos cannot have a deletion timestamp.');
}

export function validateGardenMediaRecord(record) {
	validateFields(record, ['id', 'gardenId', 'mediaId', 'createdAt']);
	validateRecordId(record.gardenId, 'gardenId');
	validateRecordId(record.mediaId, 'mediaId');
	if (record.id === record.gardenId || record.id === record.mediaId) invalid('id', 'Expected an independent association ID.');
}

export function validateTagRecord(record) {
	validateFields(record, ['id', 'name', 'color', 'isSystem', 'createdAt', 'updatedAt']);
	if (typeof record.name !== 'string' || !record.name || record.name.trim() !== record.name) {
		invalid('name', 'Expected a nonempty trimmed tag name.');
	}
	if (typeof record.color !== 'string' || !/^#[0-9a-f]{6}$/i.test(record.color)) invalid('color', 'Expected #RRGGBB.');
	if (typeof record.isSystem !== 'boolean') invalid('isSystem', 'Expected a boolean.');
}

export function validateWebP(blob, field) {
	if (!(blob instanceof Blob) || blob.type !== 'image/webp' || !blob.size) invalid(field, 'Expected a nonempty WebP blob.');
}

export async function hashDisplayBlob(displayBlob) {
	validateWebP(displayBlob, 'displayBlob');
	return bytesToHex(sha256(new Uint8Array(await displayBlob.arrayBuffer())));
}

// Reads may have only one rendition. Writes and audits require both below.
export function validateMediaDataIdentity(record, { collectionId, mediaId } = {}) {
	validateFields(record, ['id', 'collectionId', 'originalFilename', 'photoDate', 'importedAt'], ['displayBlob', 'thumbBlob']);
	validateRecordId(record.collectionId, 'collectionId');
	if (collectionId !== undefined && record.collectionId !== collectionId) invalid('collectionId', 'Wrong collection.');
	if (mediaId !== undefined && record.id !== mediaId) invalid('id', 'Wrong media ID.');
	if (typeof record.originalFilename !== 'string' || !record.originalFilename.trim()) {
		invalid('originalFilename', 'Expected a filename.');
	}
	photoYear(record.photoDate);
}

export function validateMediaDataRecord(record, options) {
	validateMediaDataIdentity(record, options);
	validateWebP(record.displayBlob, 'displayBlob');
	validateWebP(record.thumbBlob, 'thumbBlob');
}
