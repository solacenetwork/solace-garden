import { IDBFactory, IDBKeyRange, IDBObjectStore } from 'fake-indexeddb';
import { afterEach, beforeAll, beforeEach, expect, it, vi } from 'vitest';
import fixture from '../../../tests/fixtures/sample-data.json';
import { exportBackup } from '../../services/backup/export.js';
import { restoreBackup } from '../../services/backup/restore.js';
import { createBackupStaging } from '../backupStaging.js';
import { openExisting } from './databaseLifecycle.js';
import { discoverDatabaseNames } from './gardenDatabase.js';
import { initializeDexieStorage } from './initializeDexieStorage.js';
import { lockManager } from './testLockManager.js';

let file, dependencies, session, staging, control, original, marker, collectionId;
const main = () => control.table('configuration').get('main');
const registry = () => control.table('collectionRegistry');
const activate = () => session.activateRestore(marker, { authorized: true });
const prepare = async () => { ({ marker } = await staging.prepare(file)); };
async function inspect(name, action) {
	const db = await openExisting(name, dependencies);
	try {
		return await action(db);
	} finally {
		db.close();
	}
}

beforeAll(async () => {
	const garden = fixture.origins[0].indexedDB.find(db => db.name.startsWith('solace-garden-data-'));
	const dataset = Object.fromEntries(garden.stores.map(store => [store.name, store.records.map(row => row.value)]));
	collectionId = dataset.collection[0].collectionId;
	file = (await exportBackup({ snapshot: { dataset } })).blob;
});

beforeEach(async () => {
	dependencies = { indexedDB: new IDBFactory(), IDBKeyRange, locks: lockManager() };
	session = await initializeDexieStorage({ dependencies });
	control = await openExisting('solace-config', dependencies);
	[original] = await registry().toArray();
	staging = createBackupStaging({ dependencies });
	marker = undefined;
});

afterEach(() => {
	vi.restoreAllMocks();
	if (marker) staging.release(marker);
	session.close?.();
	control.close();
});

it.each([false, true])('requires positive confirmation through the regular restore workflow (confirmed %s)', async confirmed => {
	session = await session.restart();
	const ask = vi.fn(async () => confirmed);
	const beginActivation = vi.fn();
	const result = restoreBackup(file, {
		staging, session, ask, beginActivation, signal: new AbortController().signal, onProgress() {},
	});
	if (!confirmed) {
		await expect(result).rejects.toMatchObject({ name: 'AbortError' });
		expect(beginActivation).not.toHaveBeenCalled();
		expect(await registry().toArray()).toEqual([original]);
		expect((await main()).recoveryState).toBeNull();
		expect(await discoverDatabaseNames(dependencies)).toHaveLength(3);
		return;
	}
	expect(await result).toBe(true);
	expect(ask).toHaveBeenCalledExactlyOnceWith('confirm', expect.any(Object));
	const switched = await main();
	expect(switched.activeMediaDatabase).not.toBe(original.mediaDatabase);
	expect(switched.previousDatabase).toBe(original.gardenDatabase);
	expect(await registry().get(original.collectionId)).toEqual({ ...original, gardenDatabase: null });
	expect(await registry().get(collectionId)).toEqual({
		collectionId, gardenDatabase: switched.activeDatabase, mediaDatabase: switched.activeMediaDatabase,
	});
	await inspect(switched.activeMediaDatabase, async db => {
		expect(await db.table('identity').get('main')).toMatchObject({ collectionId });
		expect(await db.table('mediaData').count()).toBe(0);
	});
	session = await session.restart();
	expect(session).toMatchObject({ status: 'ready', recovery: { status: 'accepted' }, mediaDatabaseName: switched.activeMediaDatabase });
	expect((await main()).initialInstallation).toBeUndefined();
	const names = await discoverDatabaseNames(dependencies);
	expect(names).toContain(original.mediaDatabase);
	expect(names).not.toContain(original.gardenDatabase);
	const { dataset } = await session.backupSnapshotSource.capture();
	expect(dataset.gardens).toHaveLength(125);
	const edit = dataset.drafts.find(row => row.kind === 'garden' && !row.isNew);
	const snapshot = await session.repositories.gardens.getEditSnapshot(edit.subjectId);
	expect(snapshot.draft).toEqual(edit);
	expect(snapshot.garden.updatedAt).toBe(edit.baseUpdatedAt);
	expect(snapshot.garden.notes).toBeNull();
	expect(snapshot.draft.fields.notes).toBe('Check spacing before planting.');
});

it.each(['notes', 'listItems', 'drafts', 'media', 'gardenMedia', 'tags', 'gardens', 'gardenTemplates', 'location', 'timestamp', 'type',
	'collection', 'missing media', 'identity', 'binary', 'registry', 'provenance'])(
	'rechecks persisted %s after preparation before allowing a different collection', async fault => {
		await prepare();
		await inspect(original.gardenDatabase, async db => {
			if (['notes', 'listItems', 'drafts', 'media', 'gardenMedia', 'tags', 'gardens', 'gardenTemplates'].includes(fault)) {
				await db.table(fault).add({ id: crypto.randomUUID() });
			}
			if (fault === 'location') await db.table('locations').toCollection().modify({ hardinessZone: '8a' });
			if (fault === 'timestamp') await db.table('locations').toCollection().modify({
				createdAt: '2025-01-01T00:00:00.000Z', updatedAt: '2025-01-01T00:00:00.000Z',
			});
			if (fault === 'type') await db.table('gardenTypes').update('other', { description: 'Customized' });
			if (fault === 'collection') await db.table('collection').update('main', { collectionName: 'Custom' });
		});
		await inspect(original.mediaDatabase, async db => {
			if (fault === 'missing media') await db.delete();
			if (fault === 'identity') await db.table('identity').update('main', { collectionId });
			if (fault === 'binary') await db.table('mediaData').add({ id: crypto.randomUUID(), displayBlob: new Blob(['data']) });
		});
		if (fault === 'registry') await registry().add({ ...original, collectionId, gardenDatabase: null });
		if (fault === 'provenance') await control.table('configuration').update('main', { initialInstallation: null });
		const before = await main();
		const inventory = await discoverDatabaseNames(dependencies);
		await expect(activate()).rejects.toMatchObject({ code: 'COLLECTION_MISMATCH', restartRequired: false });
		expect(await main()).toEqual(before);
		expect(await discoverDatabaseNames(dependencies)).toEqual(inventory);
	});

it('restores original ownership on failed verification and reuses only the incoming reservation on retry', async () => {
	await prepare();
	await expect(session.activateRestore(marker)).rejects.toThrow(/authorization/);
	await activate();
	const incoming = (await main()).activeMediaDatabase;
	await inspect(marker.databaseName, db => db.table('gardens').clear());
	session = await session.restart();
	expect(session).toMatchObject({ recovery: { status: 'rolled-back' }, mediaDatabaseName: original.mediaDatabase });
	expect(await registry().get(original.collectionId)).toEqual(original);
	expect(await registry().get(collectionId)).toEqual({ collectionId, gardenDatabase: null, mediaDatabase: incoming });
	await prepare();
	await activate();
	session = await session.restart();
	expect(session).toMatchObject({ recovery: { status: 'accepted' }, mediaDatabaseName: incoming });
});

it('keeps the original pair after interrupted publication and verifies the reserved database on retry', async () => {
	await prepare();
	const put = IDBObjectStore.prototype.put;
	const failure = vi.spyOn(IDBObjectStore.prototype, 'put').mockImplementation(function (value, ...args) {
		if (this.name === 'configuration' && value.recoveryState?.type === 'activating') throw new Error('Interrupted');
		return put.call(this, value, ...args);
	});
	await expect(activate()).rejects.toThrow('Interrupted');
	failure.mockRestore();
	staging.release(marker);
	const reserved = 'solace-media-data-' + (await main()).initialInstallation.incoming.databaseId;
	expect(await registry().toArray()).toEqual([original]);
	session = await session.restart();
	expect(session.mediaDatabaseName).toBe(original.mediaDatabase);
	await prepare();
	await activate();
	expect((await main()).activeMediaDatabase).toBe(reserved);
});

it('rejects a late draft write while preparing incoming Media without publishing either pointer', async () => {
	await prepare();
	const discover = dependencies.indexedDB.databases.bind(dependencies.indexedDB);
	vi.spyOn(dependencies.indexedDB, 'databases').mockImplementationOnce(async () => {
		await inspect(original.gardenDatabase, db => db.table('drafts').add({ id: crypto.randomUUID() }));
		return discover();
	});
	await expect(activate()).rejects.toMatchObject({ code: 'COLLECTION_MISMATCH', restartRequired: true });
	expect(await registry().toArray()).toEqual([original]);
	expect(await main()).toMatchObject({ activeDatabase: original.gardenDatabase, activeMediaDatabase: original.mediaDatabase });
});

it('refuses to accept or retire either Garden with conflicting ownership after activation', async () => {
	await prepare();
	await activate();
	await registry().update(collectionId, { mediaDatabase: original.mediaDatabase });
	session = await session.restart();
	expect(session).toMatchObject({ status: 'recovery-required', error: { code: 'RESTORE_RECOVERY_FAILED' } });
	expect(await discoverDatabaseNames(dependencies)).toEqual(expect.arrayContaining([
		original.gardenDatabase, marker.databaseName, original.mediaDatabase, (await main()).activeMediaDatabase,
	]));
});

it('keeps a restored minimal dataset protected even when it looks like seeded defaults', async () => {
	const snapshot = await session.backupSnapshotSource.capture();
	({ marker } = await staging.prepare((await exportBackup({ snapshot })).blob));
	await activate();
	session = await session.restart();
	expect(session.recovery.status).toBe('accepted');
	await session.acknowledgeRestore(() => true);
	await prepare();
	await expect(activate()).rejects.toMatchObject({ code: 'COLLECTION_MISMATCH', restartRequired: false });
});
