import { validateCollectionIdentity, validateName } from '../../storage/collection.js';
import { ValidationError } from '../../storage/errors.js';
import { validateUtcTimestamp } from '../../storage/validation.js';
import { BACKUP_DEFINITION } from './definition.js';

const { application, formatVersion, payloads } = BACKUP_DEFINITION;
const payloadsByPath = new Map(payloads.map((member) => [member.path, member]));

function requireFields(record, fields, field) {
	if (!record || Object.getPrototypeOf(record) !== Object.prototype ||
		Object.keys(record).length !== fields.length ||
		fields.some((key) => !Object.hasOwn(record, key))) {
		throw new ValidationError('INVALID_BACKUP_FIELDS',
			`${field} must contain exactly these fields: ${fields.join(', ')}.`, { field });
	}
}

function validateSize(value, field) {
	if (!Number.isSafeInteger(value) || value < 0) {
		throw new ValidationError('INVALID_BACKUP_SIZE',
			`${field} must be a nonnegative safe integer.`, { field });
	}
}

function validateInventory(files) {
	if (!Array.isArray(files) || files.length !== payloads.length) {
		throw new ValidationError('INVALID_BACKUP_INVENTORY',
			`Inventory must contain exactly ${payloads.length} payload entries.`, { field: 'files' });
	}

	let bytes = 0;
	const byPath = new Map();
	for (const entry of files) {
		const path = entry?.path;
		const member = payloadsByPath.get(path);
		if (!member || byPath.has(path)) {
			throw new ValidationError(member ? 'DUPLICATE_BACKUP_PATH' : 'UNEXPECTED_BACKUP_PATH',
				member ? 'Inventory contains a duplicate payload path.' : 'Inventory contains an unsupported payload path.',
				{ field: typeof path === 'string' ? path : 'files' });
		}

		const isDataset = member.kind === 'records';
		requireFields(entry, isDataset ? ['path', 'bytes', 'recordCount'] : ['path', 'bytes'], path);
		validateSize(entry.bytes, `${path}.bytes`);
		if (isDataset) validateSize(entry.recordCount, `${path}.recordCount`);
		bytes += entry.bytes;
		validateSize(bytes, 'inventory total bytes');
		byPath.set(path, entry);
	}
	return { bytes, byPath };
}

function validateManifestHeader(manifest) {
	const optional = manifest && Object.hasOwn(manifest, 'sourceDeviceName') ? ['sourceDeviceName'] : [];
	requireFields(manifest, [...optional, 'collectionId', 'collectionName', 'application', 'formatVersion', 'appVersion', 'exportedAt', 'storage', 'files'], 'manifest');
	if (manifest.application !== application) {
		throw new ValidationError('INVALID_BACKUP_APPLICATION',
			'Manifest must identify SOLACE Garden.', { field: 'application' });
	}
	if (manifest.formatVersion !== formatVersion) {
		throw new ValidationError('UNSUPPORTED_BACKUP_VERSION',
			`Manifest formatVersion must be ${formatVersion}.`, { field: 'formatVersion' });
	}
	if (typeof manifest.appVersion !== 'string' || !manifest.appVersion.trim() ||
		manifest.appVersion !== manifest.appVersion.trim()) {
		throw new ValidationError('INVALID_APP_VERSION',
			'Manifest appVersion must identify the exporting application version.', { field: 'appVersion' });
	}
	validateCollectionIdentity(manifest);
	if (optional.length) validateName(manifest.sourceDeviceName, 'sourceDeviceName');
	validateUtcTimestamp(manifest.exportedAt, 'exportedAt');
}

export function validateBackupManifest(manifest) {
	validateManifestHeader(manifest);
	const { files, storage } = manifest;
	requireFields(storage, ['dataBytes', 'mediaBytes', 'totalBytes'], 'storage');
	for (const field of ['dataBytes', 'mediaBytes', 'totalBytes']) {
		validateSize(storage[field], `storage.${field}`);
	}
	const { bytes } = validateInventory(files);
	if (storage.dataBytes !== bytes || storage.mediaBytes !== 0 || storage.totalBytes !== bytes) {
		throw new ValidationError('BACKUP_STORAGE_MISMATCH',
			'Data and total bytes must match the payload inventory, with zero media bytes.',
			{ field: 'storage' });
	}
}

export function createBackupManifest({ appVersion, instant, files, collectionId, collectionName, sourceDeviceName }) {
	const { bytes } = validateInventory(files);
	const manifest = {
		application,
		formatVersion,
		appVersion,
		collectionId,
		collectionName,
		...(sourceDeviceName === undefined ? {} : { sourceDeviceName }),
		exportedAt: instant.toISOString(),
		storage: { dataBytes: bytes, mediaBytes: 0, totalBytes: bytes },
		files: files.map((entry) => ({ ...entry })),
	};
	validateManifestHeader(manifest);
	return manifest;
}

export function verifyBackupPayloadMetadata(manifest, actualFiles) {
	validateBackupManifest(manifest);
	const { byPath } = validateInventory(actualFiles);
	for (const { path, bytes, recordCount } of manifest.files) {
		const actual = byPath.get(path);
		if (actual.bytes !== bytes || actual.recordCount !== recordCount) {
			const field = actual.bytes !== bytes ? 'bytes' : 'recordCount';
			throw new ValidationError('BACKUP_PAYLOAD_MISMATCH',
				`Actual ${field} for ${path} differs from the manifest.`, { field: `${path}.${field}` });
		}
	}
}

export function getUtf8ByteLength(jsonText) {
	return new TextEncoder().encode(jsonText).byteLength;
}
