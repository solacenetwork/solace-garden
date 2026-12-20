import { describe, expect, it } from 'vitest';
import { BACKUP_DEFINITION } from './definition.js';
import {
	createBackupManifest,
	getUtf8ByteLength,
	validateBackupManifest,
	verifyBackupPayloadMetadata,
} from './manifest.js';

const identity = { collectionId: 'd792f6a3-69b2-485a-af02-ab049d9ac02a', collectionName: 'My Garden' };
const instant = new Date('2026-12-02T20:00:00.123Z');
const appVersion = '0.0.3-alpha';
const unicodeJson = JSON.stringify([{ name: 'Été 🌱' }]);

function inventory() {
	return BACKUP_DEFINITION.payloads.map(({ kind, path, store }) => {
		if (kind === 'configuration') {
			return { path, bytes: getUtf8ByteLength('{"preferences":{"showWelcomeAtStartup":true}}') };
		}
		return store === 'gardens'
			? { path, bytes: getUtf8ByteLength(unicodeJson), recordCount: 1 }
			: { path, bytes: 2, recordCount: 0 };
	});
}

function manifest() {
	return createBackupManifest({ ...identity, appVersion, instant, files: inventory() });
}

describe('backup manifest', () => {
	it('constructs a complete manifest with canonical UTC, UTF-8 byte totals and empty-array counts', () => {
		const files = inventory();
		const result = createBackupManifest({ ...identity, appVersion, instant, files });
		expect(result).toEqual({
			...identity, application: 'solace-garden', formatVersion: 1, appVersion,
			exportedAt: '2026-12-02T20:00:00.123Z',
			storage: { dataBytes: 86, mediaBytes: 0, totalBytes: 86 },
			files,
		});
		expect(getUtf8ByteLength(unicodeJson)).toBe(23);
		expect(unicodeJson.length).toBe(19);
		expect(result.files).toHaveLength(11);
		expect(result.files.find(({ path }) => path === 'data/notes.json')).toEqual({
			path: 'data/notes.json', bytes: 2, recordCount: 0,
		});
		expect(() => validateBackupManifest(result)).not.toThrow();
		files[0].bytes = 0;
		expect(() => validateBackupManifest(result)).not.toThrow();
	});

	it.each([
		{ collectionId: 'bad' }, { collectionName: '' }, { collectionName: ' padded' },
		{ sourceDeviceName: null }, { sourceDeviceName: ' ' }, { deviceName: 'private' },
	])('rejects invalid identity or device fields %j', fields => {
		expect(() => validateBackupManifest({ ...manifest(), ...fields })).toThrow();
	});

	it.each(['collectionId', 'collectionName'])('requires %s', field => {
		const value = manifest();
		delete value[field];
		expect(() => validateBackupManifest(value)).toThrow();
	});

	it.each([2, '1', 1.1, null])('rejects unsupported version %s', (formatVersion) => {
		expect(() => validateBackupManifest({ ...manifest(), formatVersion }))
			.toThrow(expect.objectContaining({ code: 'UNSUPPORTED_BACKUP_VERSION' }));
	});

	it.each([
		['application', 'another-app', 'INVALID_BACKUP_APPLICATION'],
		['appVersion', 1, 'INVALID_APP_VERSION'],
		['appVersion', ' ', 'INVALID_APP_VERSION'],
		['exportedAt', 0, 'INVALID_TIMESTAMP'],
		['exportedAt', '2026-12-02T20:00:00Z', 'INVALID_TIMESTAMP'],
		['exportedAt', '2026-12-02T15:00:00.123-05:00', 'INVALID_TIMESTAMP'],
		['exportedAt', '2026-02-30T20:00:00.123Z', 'INVALID_TIMESTAMP'],
		['storage', [], 'INVALID_BACKUP_FIELDS'],
		['files', {}, 'INVALID_BACKUP_INVENTORY'],
	])('rejects invalid %s value %s', (field, value, code) => {
		expect(() => validateBackupManifest({ ...manifest(), [field]: value }))
			.toThrow(expect.objectContaining({ code, field }));
	});

	it.each(['application', 'formatVersion', 'appVersion', 'exportedAt', 'storage', 'files'])(
		'requires %s', (field) => {
			const result = manifest();
			delete result[field];
			expect(() => validateBackupManifest(result))
				.toThrow(expect.objectContaining({ code: 'INVALID_BACKUP_FIELDS' }));
		},
	);

	it.each([
		[(files) => files.pop(), 'INVALID_BACKUP_INVENTORY'],
		[(files) => { files[1].path = 'data/future.json'; }, 'UNEXPECTED_BACKUP_PATH'],
		[(files) => { files[1].path = 'manifest.json'; }, 'UNEXPECTED_BACKUP_PATH'],
		[(files) => { files[1].path = files[2].path; }, 'DUPLICATE_BACKUP_PATH'],
		[(files) => { files[0].recordCount = 0; }, 'INVALID_BACKUP_FIELDS'],
		[(files) => { delete files[1].recordCount; }, 'INVALID_BACKUP_FIELDS'],
		[(files) => { files[1].crc32 = 0; }, 'INVALID_BACKUP_FIELDS'],
	])('rejects invalid inventory (%#)', (change, code) => {
		const result = manifest();
		change(result.files);
		expect(() => validateBackupManifest(result)).toThrow(expect.objectContaining({ code }));
		expect(() => createBackupManifest({ ...identity, appVersion, instant, files: result.files }))
			.toThrow(expect.objectContaining({ code }));
	});

	it.each([-1, 0.5, Number.MAX_SAFE_INTEGER + 1, '2', Infinity])(
		'rejects invalid byte counts and record counts (%s)', (value) => {
			for (const field of ['bytes', 'recordCount']) {
				const result = manifest();
				result.files[1][field] = value;
				expect(() => validateBackupManifest(result))
					.toThrow(expect.objectContaining({ code: 'INVALID_BACKUP_SIZE' }));
			}
			const result = manifest();
			result.storage.totalBytes = value;
			expect(() => validateBackupManifest(result))
				.toThrow(expect.objectContaining({ code: 'INVALID_BACKUP_SIZE' }));
		},
	);

	it('rejects overflow when individual entries fit safely', () => {
		const result = manifest();
		result.files[0].bytes = Number.MAX_SAFE_INTEGER;
		expect(() => validateBackupManifest(result))
			.toThrow(expect.objectContaining({ code: 'INVALID_BACKUP_SIZE', field: 'inventory total bytes' }));
		expect(() => createBackupManifest({ ...identity, appVersion, instant, files: result.files }))
			.toThrow(expect.objectContaining({ code: 'INVALID_BACKUP_SIZE' }));
	});

	it.each(['dataBytes', 'mediaBytes', 'totalBytes'])('rejects inconsistent %s', (field) => {
		const result = manifest();
		result.storage[field] += 1;
		expect(() => validateBackupManifest(result))
			.toThrow(expect.objectContaining({ code: 'BACKUP_STORAGE_MISMATCH' }));
	});

	it('rejects unsupported manifest metadata', () => {
		expect(() => validateBackupManifest({ ...manifest(), gitCommit: 'abc' }))
			.toThrow(expect.objectContaining({ code: 'INVALID_BACKUP_FIELDS' }));
	});

	it('compares actual metadata by path regardless of inventory order', () => {
		expect(() => verifyBackupPayloadMetadata(manifest(), inventory().reverse())).not.toThrow();
	});

	it.each(['bytes', 'recordCount'])('identifies mismatched actual %s', (field) => {
		const result = manifest();
		const actual = inventory();
		actual[1][field] += 1;
		expect(() => validateBackupManifest(result)).not.toThrow();
		expect(() => verifyBackupPayloadMetadata(result, actual))
			.toThrow(expect.objectContaining({
				code: 'BACKUP_PAYLOAD_MISMATCH', field: `data/gardens.json.${field}`,
			}));
	});
});
