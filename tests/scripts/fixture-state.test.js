import { IDBFactory, IDBKeyRange } from 'fake-indexeddb';
import { expect, it } from 'vitest';
import { validateBackupDataset } from '../../src/services/backup/datasetValidation.js';
import { initializeDexieStorage } from '../../src/storage/dexie/initializeDexieStorage.js';
import fixture from '../fixtures/sample-data.json';
import { readAndValidateFixture, resolveFixturePath, validateStorageState } from './fixture-state.mjs';

function loadDatabase(factory, database) {
	return new Promise((resolve, reject) => {
		const request = factory.open(database.name, database.version);
		request.onupgradeneeded = () => {
			for (const store of database.stores) {
				const table = request.result.createObjectStore(store.name, {
					keyPath: store.keyPath, autoIncrement: store.autoIncrement,
				});
				for (const index of store.indexes) {
					table.createIndex(index.name, index.keyPathArray ?? index.keyPath, index);
				}
				for (const row of store.records) table.add(row.value);
			}
		};
		request.onerror = () => reject(request.error);
		request.onsuccess = () => {
			request.result.close();
			resolve();
		};
	});
}

it('loads the canonical snapshot through ordinary startup with its original Garden and verified empty Media', async () => {
	const snapshot = await readAndValidateFixture(resolveFixturePath('sample-data.json'));
	expect(snapshot.warnings).toEqual([expect.stringContaining('references a deleted Location')]);
	expect(snapshot.collectionId).toBe('d792f6a3-69b2-485a-af02-ab049d9ac02a');
	const dependencies = { indexedDB: new IDBFactory(), IDBKeyRange };
	const databases = snapshot.fixture.origins[0].indexedDB;
	expect(databases).toHaveLength(3);
	for (const db of databases) await loadDatabase(dependencies.indexedDB, db);
	const session = await initializeDexieStorage({ dependencies });
	try {
		expect(session).toMatchObject({
			status: 'ready', databaseName: snapshot.activeDatabaseName, mediaDatabaseName: snapshot.activeMediaDatabaseName,
		});
		const { dataset } = await session.backupSnapshotSource.capture();
		const garden = databases.find(db => db.name === snapshot.activeDatabaseName);
		expect(dataset).toEqual(Object.fromEntries(garden.stores.map(store => [store.name, store.records.map(row => row.value)])));
		expect(Object.values(dataset).flat()).toHaveLength(241);
		expect(validateBackupDataset(dataset)).toMatchObject({ valid: true, warnings: [{ code: 'STALE_TEMPLATE_LOCATION' }] });
	} finally {
		session.close?.();
	}
});

it.each(['Garden version', 'association uniqueness', 'unique hash', 'orphan photo link', 'control version', 'registry key', 'registry owner', 'duplicate claim', 'missing collection', 'collection ID',
	'main pointer', 'missing Media', 'Media version', 'physical UUID', 'wrong identity', 'extra identity', 'nonempty data'])(
	'rejects invalid fixture state during capture and restore for %s', fault => {
		const state = structuredClone(fixture);
		const databases = state.origins[0].indexedDB;
		const store = name => databases.flatMap(db => db.stores).find(item => item.name === name);
		const registry = store('collectionRegistry');
		const identity = store('identity');
		if (fault === 'Garden version') databases.find(db => db.stores.includes(store('media'))).version = 30;
		if (fault === 'association uniqueness') store('gardenMedia').indexes.find(index => index.name === '[gardenId+mediaId]').unique = false;
		if (fault === 'unique hash') store('media').indexes.find(index => index.name === 'contentHash').unique = true;
		if (fault === 'orphan photo link') store('gardenMedia').records.push({ value: {
			id: crypto.randomUUID(), gardenId: store('gardens').records[0].value.id, mediaId: crypto.randomUUID(),
			createdAt: '2026-12-20T01:00:00.000Z',
		} });
		if (fault === 'control version') databases.find(db => db.name === 'solace-config').version = 10;
		if (fault === 'registry key') registry.keyPath = 'id';
		if (fault === 'registry owner') registry.records[0].value.gardenDatabase = null;
		if (fault === 'duplicate claim') registry.records.push({ value: {
			...registry.records[0].value, collectionId: crypto.randomUUID(), gardenDatabase: null,
		} });
		if (fault === 'missing collection') store('collection').records = [];
		if (fault === 'collection ID') store('collection').records[0].value.collectionId = crypto.randomUUID();
		if (fault === 'main pointer') store('configuration').records[0].value.activeMediaDatabase = null;
		if (fault === 'missing Media') databases.splice(databases.findIndex(db => db.stores.includes(identity)), 1);
		if (fault === 'Media version') databases.find(db => db.stores.includes(identity)).version++;
		if (fault === 'physical UUID') identity.records[0].value.databaseId = crypto.randomUUID();
		if (fault === 'wrong identity') identity.records[0].value.collectionId = crypto.randomUUID();
		if (fault === 'extra identity') identity.records.push({ value: { ...identity.records[0].value, id: 'extra' } });
		if (fault === 'nonempty data') store('mediaData').records.push({ value: { id: crypto.randomUUID() } });
		for (const capture of [true, false]) expect(() => validateStorageState(state, { capture })).toThrow(/Fixture validation failed/);
	});
