import Dexie from 'dexie';
import { IDBFactory, IDBKeyRange, IDBObjectStore } from 'fake-indexeddb';
import { afterEach, beforeEach, expect, it, vi } from 'vitest';
import { createUUID } from '../../utils/uuid.js';
import { createControlDatabase } from './controlDatabase.js';
import { openExisting } from './databaseLifecycle.js';
import { initializeDexieStorage } from './initializeDexieStorage.js';

let dependencies, control, session;
const start = () => initializeDexieStorage({ dependencies });
const registry = () => control.table('collectionRegistry');
const main = () => control.table('configuration').get('main');
const inventory = async () => (await dependencies.indexedDB.databases()).map(db => db.name).sort();

beforeEach(async () => {
	dependencies = { indexedDB: new IDBFactory(), IDBKeyRange };
	control = createControlDatabase({ dependencies });
	await control.open();
});

afterEach(() => {
	session?.close();
	control.close();
	vi.restoreAllMocks();
});

it('serializes concurrent first runs without Web Locks and verifies independent physical identity', async () => {
	const sessions = await Promise.all(Array.from({ length: 5 }, start));
	try {
		const { activeDatabase, activeMediaDatabase } = await main();
		expect(activeMediaDatabase).toMatch(/^solace-media-data-/);
		for (const result of sessions) {
			expect(result).toMatchObject({ status: 'ready', databaseName: activeDatabase, mediaDatabaseName: activeMediaDatabase });
		}
		const { dataset } = await sessions[0].backupSnapshotSource.capture();
		const { collectionId } = dataset.collection[0];
		expect(await inventory()).toEqual(['solace-config', activeDatabase, activeMediaDatabase]);
		expect(await registry().toArray()).toEqual([{ collectionId, gardenDatabase: activeDatabase, mediaDatabase: activeMediaDatabase }]);
		const db = await openExisting(activeMediaDatabase, dependencies);
		try {
			const databaseId = activeMediaDatabase.slice(-36);
			expect(new Set([databaseId, collectionId, activeDatabase.slice(-36)]).size).toBe(3);
			expect(await db.table('identity').toArray()).toEqual([{ id: 'main', collectionId, databaseId, createdAt: expect.any(String) }]);
			expect(await db.table('mediaData').count()).toBe(0);
			expect(JSON.stringify(dataset)).not.toContain(activeMediaDatabase);
		} finally {
			db.close();
		}
	} finally {
		sessions.forEach(result => result.close?.());
	}
});

it.each(['missing', 'wrong collection', 'wrong physical id', 'extra identity', 'extra configuration', 'invalid time', 'schema', 'duplicate claim', 'unregistered', 'wrong pointer'])(
	'keeps Garden usable without repairing or adopting Media for %s', async fault => {
		session = await start();
		const name = session.mediaDatabaseName;
		session.close();
		const db = await openExisting(name, dependencies);
		const [owner] = await registry().toArray();
		try {
			if (fault === 'missing' || fault === 'schema') await db.delete();
			if (fault === 'schema') {
				const foreign = new Dexie(name, dependencies);
				foreign.version(0.5).stores({ private: 'id' });
				await foreign.open();
				foreign.close();
			}
			if (fault === 'wrong collection') await db.table('identity').update('main', { collectionId: createUUID() });
			if (fault === 'wrong physical id') await db.table('identity').update('main', { databaseId: createUUID() });
			if (fault === 'invalid time') await db.table('identity').update('main', { createdAt: 'yesterday' });
			if (fault === 'extra configuration') await control.table('configuration').add({ ...await main(), id: 'another' });
			if (fault === 'extra identity') await db.table('identity').add({ id: 'another' });
			if (fault === 'duplicate claim') await registry().add({ ...owner, collectionId: createUUID(), gardenDatabase: null });
			if (fault === 'unregistered') await registry().clear();
			if (fault === 'wrong pointer') await control.table('configuration').update('main', { activeMediaDatabase: 'solace-media-data-' + createUUID() });
		} finally {
			db.close();
		}
		const before = await dependencies.indexedDB.databases();
		const claims = await registry().toArray();
		const original = await main();
		const deletion = vi.spyOn(dependencies.indexedDB, 'deleteDatabase');
		session = await start();
		expect(session).toMatchObject({ status: 'ready', mediaDatabaseName: null });
		expect((await session.backupSnapshotSource.capture()).dataset.collection[0].collectionId).toBe(owner.collectionId);
		expect(await dependencies.indexedDB.databases()).toEqual(before);
		expect(await registry().toArray()).toEqual(claims);
		expect(await main()).toEqual(original);
		expect(deletion).not.toHaveBeenCalled();
	},
);

it.each([false, true])('checks a durable reservation after interruption before publication (tampered %s)', async tampered => {
	const original = IDBObjectStore.prototype.add;
	const failure = vi.spyOn(IDBObjectStore.prototype, 'add').mockImplementation(function (...args) {
		if (this.name === 'collectionRegistry') throw new Error('interrupted');
		return original.apply(this, args);
	});
	const failed = await start();
	failure.mockRestore();
	expect(failed.error.code).toBe('INITIALIZATION_INCOMPLETE');
	const pending = await main();
	expect(pending.activeMediaDatabase).toBeNull();
	expect(await registry().count()).toBe(0);
	const name = 'solace-media-data-' + pending.recoveryState.media.databaseId;
	expect(await inventory()).toContain(name);
	if (tampered) {
		const db = await openExisting(name, dependencies);
		await db.table('identity').update('main', { createdAt: '2020-01-01T00:00:00.000Z' });
		db.close();
	}
	session = await start();
	expect(session.mediaAvailable).toBe(!tampered);
	expect(session.mediaDatabaseName).toBe(tampered ? null : name);
	expect(await inventory()).toContain(name);
	expect(await registry().count()).toBe(1);
});

it('finishes Garden alone on a Media creation failure and never provisions on ordinary restart', async () => {
	const open = dependencies.indexedDB.open.bind(dependencies.indexedDB);
	const failure = vi.spyOn(dependencies.indexedDB, 'open').mockImplementation((name, ...args) => {
		if (name.startsWith('solace-media-data-')) throw new DOMException('No space', 'QuotaExceededError');
		return open(name, ...args);
	});
	session = await start();
	failure.mockRestore();
	expect(session).toMatchObject({ status: 'ready', mediaDatabaseName: null });
	session = await session.restart();
	expect(session.mediaDatabaseName).toBeNull();
	expect(await inventory()).toEqual(['solace-config', session.databaseName]);
});

it('bounds a queued Media open and closes the late connection', async () => {
	session = await start();
	const name = session.mediaDatabaseName;
	session.close();
	const blocker = await openExisting(name, dependencies);
	blocker.on('versionchange', () => false);
	const upgrade = dependencies.indexedDB.open(name, 11);
	const done = new Promise(resolve => {
		upgrade.onsuccess = () => {
			upgrade.result.close();
			resolve();
		};
	});
	try {
		session = await start();
		expect(session).toMatchObject({ status: 'ready', mediaDatabaseName: null });
	} finally {
		blocker.close();
		await done;
	}
});

it('does not reserve or publish Media during ambiguous first-run initialization', async () => {
	await control.table('configuration').add({ id: 'another' });
	const result = await start();
	expect(result.status).toBe('recovery-required');
	expect(await registry().count()).toBe(0);
	expect((await main()).activeMediaDatabase).toBeNull();
	expect((await inventory()).some(name => name.startsWith('solace-media-data-'))).toBe(false);
});
