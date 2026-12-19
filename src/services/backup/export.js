import { readDeviceName } from '../devicePreference.js';
import { archiveLimits, checkArchiveBytes, checkExtractedBytes } from './archiveLimits.js';
import { getBuildInfo } from '../../buildInfo.js';
import { ValidationError } from '../../storage/errors.js';
import { capturePortableConfiguration, validatePortableConfiguration } from './configuration.js';
import { validateBackupDataset } from './datasetValidation.js';
import { BACKUP_DEFINITION } from './definition.js';
import { formatBackupFilename } from './filename.js';
import { createBackupManifest, verifyBackupPayloadMetadata } from './manifest.js';
import { writeBackupZip } from './zip.js';

// Reject values JSON would silently discard or transform. Record rules remain in
// the shared validators; this guard only enforces lossless JSON representation.
function assertJson(value, path, ancestors = new Set()) {
	if (value === null || typeof value === 'string' || typeof value === 'boolean') return;
	if (typeof value === 'number' && Number.isFinite(value) && !Object.is(value, -0)) return;
	if (!value || typeof value !== 'object' || ancestors.has(value) ||
		Object.getPrototypeOf(value) !== (Array.isArray(value) ? Array.prototype : Object.prototype)) {
		throw new ValidationError('NON_JSON_BACKUP_VALUE', `Unsupported JSON value at ${path}.`, { field: path });
	}
	ancestors.add(value);
	const keys = Reflect.ownKeys(value).filter((key) => !(Array.isArray(value) && key === 'length'));
	if (Array.isArray(value) && (keys.length !== value.length || keys.some((key, index) => key !== String(index)))) {
		throw new ValidationError('NON_JSON_BACKUP_VALUE', `Sparse or extended array at ${path}.`, { field: path });
	}
	for (const key of keys) {
		const property = Object.getOwnPropertyDescriptor(value, key);
		if (typeof key !== 'string' || !property.enumerable || !Object.hasOwn(property, 'value')) {
			throw new ValidationError('NON_JSON_BACKUP_VALUE', `Unsupported property at ${path}.`, { field: path });
		}
		assertJson(property.value, `${path}.${key}`, ancestors);
	}
	ancestors.delete(value);
}

// Pass snapshot to retain/compare an explicit capture; otherwise supply the ready
// session's source. No dataset is retained in global state or returned redundantly.
export async function exportBackup({ source, snapshot, storage, signal, limits, now = () => new Date(), writeZip = writeBackupZip } = {}) {
	signal?.throwIfAborted();
	const bounds = archiveLimits(limits);
	const instant = new Date(now().getTime());
	const filename = formatBackupFilename(instant);
	const captured = snapshot ?? await source.capture({ signal });
	signal?.throwIfAborted();
	// Preferences are deliberately outside the IndexedDB transaction.
	const configuration = capturePortableConfiguration(storage);
	validatePortableConfiguration(configuration);
	const { dataset } = captured;
	assertJson(dataset, 'dataset');
	const validation = validateBackupDataset(dataset);
	if (!validation.valid) {
		const error = new ValidationError('INVALID_BACKUP_DATASET', 'Export stopped: correct the reported source record errors before retrying.');
		error.errors = validation.errors;
		error.warnings = validation.warnings;
		throw error;
	}
	const encoder = new TextEncoder();
	let total = 0;
	const files = [];
	const recordCounts = {};
	const members = BACKUP_DEFINITION.payloads.map(({ kind, store, path }) => {
		signal?.throwIfAborted();
		const value = kind === 'records' ? dataset[store] : configuration;
		const bytes = encoder.encode(JSON.stringify(value));
		total += bytes.byteLength;
		checkExtractedBytes(total, bounds, path);
		const metadata = { path, bytes: bytes.byteLength };
		if (kind === 'records') metadata.recordCount = recordCounts[store] = value.length;
		files.push(metadata);
		return { path, bytes };
	});
	const [{ collectionId, collectionName }] = dataset.collection;
	const manifest = createBackupManifest({
		appVersion: getBuildInfo().version, instant, files,
		collectionId, collectionName, sourceDeviceName: readDeviceName(storage),
	});
	verifyBackupPayloadMetadata(manifest, files);
	members.unshift({ path: BACKUP_DEFINITION.manifestPath, bytes: encoder.encode(JSON.stringify(manifest)) });
	checkExtractedBytes(total + members[0].bytes.byteLength, bounds, BACKUP_DEFINITION.manifestPath);
	signal?.throwIfAborted();
	const blob = await writeZip(members, { signal });
	signal?.throwIfAborted();
	checkArchiveBytes(blob.size, bounds);
	return {
		blob, filename, manifest, warnings: validation.warnings,
		statistics: { recordCounts, totalRecords: Object.values(recordCounts).reduce((sum, count) => sum + count, 0),
			payloadBytes: manifest.storage.dataBytes, zipBytes: blob.size },
	};
}
