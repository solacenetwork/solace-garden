import { expect, it } from 'vitest';
import { createUUID } from '../utils/uuid.js';
import {
	createPhotoMetadata, hashDisplayBlob, validateGardenMediaRecord,
	validateMediaDataRecord, validateMediaRecord, validateTagRecord,
} from './mediaValidation.js';

const now = '2026-12-20T10:20:30.000Z';
const fields = {
	id: createUUID(), photoDate: '2024-02-29', photoDateSource: 'import', contentHash: 'a'.repeat(64),
	createdAt: now, updatedAt: now, importedAt: now,
};

it.each(['exif', 'file', 'import', 'manual'])('derives numeric year and keeps local time for %s', photoDateSource => {
	const photo = createPhotoMetadata({ ...fields, photoDateSource, photoTime: '23:59:59' });
	expect(photo).toMatchObject({ kind: 'photo', year: 2024, tagIds: [], status: 'active', deletedAt: null, photoTime: '23:59:59' });
	const other = createPhotoMetadata(fields);
	expect(other.photoTime).toBeNull();
	expect(other.tagIds).not.toBe(photo.tagIds);
});

it.each([
	['id', 'not-a-uuid'], ['kind', 'video'], ['photoDate', '2024-02-30'], ['photoDate', '2024-2-1'],
	['year', '2024'], ['year', 2025], ['photoTime', '00:00'], ['photoTime', '23:59:59Z'], ['photoTime', '24:00:00'],
	['photoTime', '12:60:00'], ['photoDateSource', 'unknown'], ['contentHash', 'A'.repeat(64)], ['contentHash', 'a'.repeat(63)],
	['originalWidth', 1.2], ['originalHeight', 0], ['originalSize', -1], ['originalFilename', 123],
	['description', {}], ['title', []], ['tagIds', [fields.id, fields.id]], ['tagIds', ['bad']], ['tagIds', null],
	['status', 'archived'], ['status', 'deleted'], ['deletedAt', now], ['createdAt', '2024-01-01'],
	['updatedAt', '2024-02-30T12:00:00.000Z'], ['importedAt', '2024-05-01T00:00:00+05:00'],
	['gardenId', fields.id], ['displayBlob', new Blob(['binary'])], ['thumbBlob', 'data:image/webp;base64,AAAA'],
])('rejects invalid photo %s (%j)', (field, value) => {
	expect(() => validateMediaRecord({ ...createPhotoMetadata(fields), [field]: value })).toThrow();
});

it('requires explicit persisted defaults and UTC deletion time while preserving optional metadata', () => {
	const deleted = {
		...createPhotoMetadata(fields), title: 'Apple', description: 'Spring', originalWidth: 2000,
		originalHeight: 1000, originalSize: 12345, originalFilename: 'spring.jpg', status: 'deleted', deletedAt: now,
	};
	expect(() => validateMediaRecord(deleted)).not.toThrow();
	for (const key of ['photoTime', 'tagIds', 'deletedAt', 'contentHash', 'year']) {
		const copy = { ...deleted };
		delete copy[key];
		expect(() => validateMediaRecord(copy)).toThrow();
	}
});

it('checks association and shared tag shapes independently of storage', () => {
	const link = { id: createUUID(), gardenId: createUUID(), mediaId: fields.id, createdAt: now };
	expect(() => validateGardenMediaRecord(link)).not.toThrow();
	for (const patch of [{ id: fields.id }, { gardenId: null }, { mediaId: '' }, { createdAt: null }, { tagIds: [] }]) {
		expect(() => validateGardenMediaRecord({ ...link, ...patch })).toThrow();
	}
	const tag = { id: createUUID(), name: 'Bloom', color: '#aabbcc', isSystem: false, createdAt: now, updatedAt: now };
	expect(() => validateTagRecord(tag)).not.toThrow();
	for (const patch of [{ name: '' }, { name: ' bloom' }, { color: 'red' }, { isSystem: 1 }, { updatedAt: 'local' }]) {
		expect(() => validateTagRecord({ ...tag, ...patch })).toThrow();
	}
});

it('validates a separate matched pair and hashes the exact display bytes', async () => {
	const pair = {
		id: fields.id, collectionId: createUUID(), originalFilename: 'source.jpg', photoDate: fields.photoDate, importedAt: now,
		displayBlob: new Blob(['abc'], { type: 'image/webp' }), thumbBlob: new Blob(['thumb'], { type: 'image/webp' }),
	};
	const owner = { mediaId: pair.id, collectionId: pair.collectionId };
	expect(() => validateMediaDataRecord(pair, owner)).not.toThrow();
	expect(await hashDisplayBlob(pair.displayBlob)).toBe('ba7816bf8f01cfea414140de5dae2223b00361a396177a9cb410ff61f20015ad');
	for (const patch of [
		{ id: createUUID() }, { collectionId: createUUID() }, { originalBlob: pair.displayBlob },
		{ displayBlob: new Blob([], { type: 'image/webp' }) }, { thumbBlob: new Blob(['x'], { type: 'image/jpeg' }) },
		{ photoDate: '2025-02-29' }, { importedAt: null }, { originalFilename: '' },
	]) expect(() => validateMediaDataRecord({ ...pair, ...patch }, owner)).toThrow();
});
