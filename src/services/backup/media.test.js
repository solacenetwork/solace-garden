import { IDBFactory, IDBKeyRange } from 'fake-indexeddb';
import { expect, it } from 'vitest';
import fixture from '../../../tests/fixtures/sample-data.json';
import { createUUID } from '../../utils/uuid.js';
import { createPhotoMetadata } from '../../storage/mediaValidation.js';
import { createBackupStaging } from '../../storage/backupStaging.js';
import { initializeDexieStorage } from '../../storage/dexie/initializeDexieStorage.js';
import { openExisting } from '../../storage/dexie/databaseLifecycle.js';
import { lockManager } from '../../storage/dexie/testLockManager.js';
import { compareDatasets } from './compare.js';
import { validateBackupDataset } from './datasetValidation.js';
import { exportBackup } from './export.js';
import { extractBackupArchive } from './extract.js';
import { datasetFingerprint } from './fingerprint.js';
import { BackupValidator, validateForRestore } from './validator.js';
import { writeBackupZip } from './zip.js';

const now = '2026-12-20T00:00:00.000Z';
const garden = fixture.origins[0].indexedDB.find(db => db.name.startsWith('solace-garden-data-'));
function sample() {
	const data = structuredClone(Object.fromEntries(garden.stores.map(({ name, records }) =>
		[name, records.map(({ value }) => value)])));
	const tag = { id: createUUID(), name: 'Bloom', color: '#AABBCC', isSystem: false, createdAt: now, updatedAt: now };
	data.tags.push(tag);
	const photo = createPhotoMetadata({
		id: createUUID(), title: 'Bloom', tagIds: [tag.id], photoDate: '2025-12-31', photoTime: '23:59:00',
		photoDateSource: 'exif', contentHash: 'b'.repeat(64), importedAt: now, createdAt: now, updatedAt: now,
	});
	const deleted = { ...photo, id: createUUID(), status: 'deleted', deletedAt: now };
	const map = { ...photo, kind: 'map', id: createUUID(), contentHash: 'c'.repeat(64) };
	data.media.push(photo, deleted, map);
	for (const item of data.gardens.slice(0, 2)) {
		item.thumbnailMediaId = photo.id;
		item.primaryMapId = map.id;
		data.gardenMedia.push({ id: createUUID(), mediaId: map.id, gardenId: item.id, createdAt: now });
	}
	data.gardenTemplates[0].configuration.primaryMapId = map.id;
	data.gardenTemplates[1].previousPrimaryMapId = photo.id;
	for (const draft of data.drafts.filter(row => row.kind === 'garden').slice(-2)) {
		draft.previousThumbnailMediaId = map.id;
	}
	return data;
}

it.each([
	['MISSING_MEDIA_REFERENCE', data => { data.gardenTemplates[1].previousPrimaryMapId = createUUID(); }],
	['MISSING_MEDIA_REFERENCE', data => { data.drafts.find(row => row.previousThumbnailMediaId).previousThumbnailMediaId = createUUID(); }],
	['INVALID_RECORD_ID', data => { data.gardenTemplates[1].previousPrimaryMapId = 'bad'; }],
	['REFERENCE_OCCUPIED', data => { data.gardenTemplates[0].previousPrimaryMapId = data.media[0].id; }],
	['REFERENCE_OCCUPIED', data => { data.drafts.find(row => row.previousThumbnailMediaId).fields.thumbnailMediaId = data.media[0].id; }],
	['INVALID_PRIMARY_MAP', data => { data.gardenMedia.shift(); }],
	['INVALID_PRIMARY_MAP', data => { data.media[2].kind = 'photo'; }],
	['INVALID_PRIMARY_MAP', data => { Object.assign(data.media[2], { status: 'deleted', deletedAt: now }); }],
	['MEDIA_KIND_MISMATCH', data => { data.gardens[0].thumbnailMediaId = data.media[2].id; }],
	['DUPLICATE_TAG_NAME', data => data.tags.push({ ...data.tags[0], id: createUUID(), name: 'bLOOM' })],
	['DUPLICATE_GARDEN_MEDIA', data => data.gardenMedia.push({ ...data.gardenMedia[0], id: createUUID() })],
	['MISSING_GARDEN_ASSOCIATION', data => { data.gardenMedia[0].gardenId = createUUID(); }],
	['MISSING_TAG_REFERENCE', data => { data.tags = []; }],
	['MISSING_MEDIA_REFERENCE', data => { data.gardenMedia[0].mediaId = createUUID(); }],
	['MISSING_MEDIA_REFERENCE', data => { data.gardens[0].thumbnailMediaId = createUUID(); }],
	['MISSING_MEDIA_REFERENCE', data => { data.gardenTemplates[0].configuration.primaryMapId = createUUID(); }],
])('rejects %s at validation and export', async (code, change) => {
	const dataset = sample();
	change(dataset);
	expect(validateBackupDataset(dataset).errors).toContainEqual(expect.objectContaining({ code }));
	await expect(exportBackup({ snapshot: { dataset } })).rejects.toMatchObject({ code: 'INVALID_BACKUP_DATASET' });
});

it('round trips tombstones, references, tags and equal hashes without any binary payload', async () => {
	const dataset = sample();
	const { blob, manifest } = await exportBackup({ snapshot: { dataset } });
	expect(manifest.storage.mediaBytes).toBe(0);
	const { members } = await extractBackupArchive(blob);
	expect(members.size).toBe(12);
	expect([...members.keys()].some(path => /mediaData|webp/i.test(path))).toBe(false);
	const restored = await validateForRestore(blob);
	expect(restored.report.warnings).toMatchObject([{ code: 'STALE_TEMPLATE_LOCATION' }]);
	expect(restored.dataset).toEqual(dataset);
	for (const store of ['media', 'gardenMedia', 'tags']) {
		const altered = structuredClone(dataset);
		altered[store].pop();
		expect(compareDatasets(dataset, altered).equal).toBe(false);
		expect(datasetFingerprint(altered)).not.toBe(datasetFingerprint(dataset));
	}
	// A well-formed ZIP and correct manifest byte counts cannot authorize a dangling tag.
	const member = members.get('data/tags.json');
	const replacements = new TextDecoder().decode(member).replace(dataset.tags[0].id, createUUID());
	members.set('data/tags.json', new TextEncoder().encode(replacements));
	const invalid = await writeBackupZip([...members].map(([path, bytes]) => ({ path, bytes })));
	const report = await BackupValidator.validate(invalid);
	expect(report.valid).toBe(false);
	expect(report.errors).toContainEqual(expect.objectContaining({ path: 'data/media.json', code: 'MISSING_TAG_REFERENCE' }));
});

it.each(['accept', 'media', 'gardenMedia', 'tags'])('checks staged metadata at restart and preserves Media (%s)', async mode => {
	const dependencies = { indexedDB: new IDBFactory(), IDBKeyRange, locks: lockManager() };
	let session = await initializeDexieStorage({ dependencies });
	const source = session.databaseName;
	const mediaName = session.mediaDatabaseName;
	const staging = createBackupStaging({ dependencies });
	const dataset = sample();
	dataset.collection = (await session.backupSnapshotSource.capture()).dataset.collection;
	const { blob } = await exportBackup({ snapshot: { dataset } });
	const { marker } = await staging.prepare(blob);
	let db;
	try {
		await session.activateRestore(marker, { authorized: true });
		db = await openExisting(marker.databaseName, dependencies);
		if (mode !== 'accept') await db.table(mode).clear();
		db.close();
		session = await session.restart();
		expect(session.mediaDatabaseName).toBe(mediaName);
		if (mode !== 'accept') {
			expect(session).toMatchObject({ databaseName: source, recovery: { status: 'rolled-back' } });
			return;
		}
		expect(session.recovery.status).toBe('accepted');
		expect(compareDatasets(dataset, (await session.backupSnapshotSource.capture()).dataset).equal).toBe(true);
		db = await openExisting(session.databaseName, dependencies);
		expect(await db.table('media').where('contentHash').equals(dataset.media[0].contentHash).count()).toBe(2);
		await expect(db.table('gardenMedia').add({ ...dataset.gardenMedia[0], id: createUUID() })).rejects.toMatchObject({ name: 'ConstraintError' });
		await session.repositories.gardens.removePermanently(dataset.gardens[0].id, now);
		expect(await db.table('gardenMedia').toArray()).toEqual([dataset.gardenMedia[1]]);
		expect(await db.table('media').count()).toBe(3);
		expect(await db.table('tags').count()).toBe(1);
		expect(validateBackupDataset((await session.backupSnapshotSource.capture()).dataset).valid).toBe(true);
	} finally {
		db?.close();
		staging.release(marker);
		session.close?.();
	}
});
