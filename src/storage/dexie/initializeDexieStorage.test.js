import Dexie from 'dexie';
import { IDBFactory, IDBKeyRange } from 'fake-indexeddb';
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import {
	CONTROL_DATABASE_NAME,
	CONTROL_STORE_NAME,
	GARDEN_INDEXES,
	GARDEN_STORES,
	GARDEN_STORES_V1,
	MAIN_CONFIG_ID,
} from './constants.js';
import { createControlDatabase } from './controlDatabase.js';
import { probeDatabaseExists } from './databaseProbe.js';
import { createGardenDatabase } from './gardenDatabase.js';
import { initializeDexieStorage } from './initializeDexieStorage.js';

const UUID_ONE = '550e8400-e29b-41d4-a716-446655440000';
const UUID_TWO = '2c1f8f28-9624-4d40-8c5f-4d7bb793d641';

describe('Dexie storage initialization', () => {
	let indexedDB;
	let dependencies;
	let createdDatabases;

	beforeEach(() => {
		indexedDB = new IDBFactory();
		dependencies = { indexedDB, IDBKeyRange };
		createdDatabases = new Set([CONTROL_DATABASE_NAME]);
	});

	afterEach(async () => {
		await Promise.all(
			Array.from(createdDatabases, (databaseName) =>
				new Dexie(databaseName, dependencies).delete(),
			),
		);
	});

	async function initialize(options = {}) {
		const result = await initializeDexieStorage({
			dependencies,
			randomUUID: () => UUID_ONE,
			...options,
		});

		if (result.databaseName) {
			createdDatabases.add(result.databaseName);
		}

		return result;
	}

	async function readConfiguration() {
		const controlDatabase = createControlDatabase({
			dependencies,
			randomUUID: () => UUID_TWO,
		});
		await controlDatabase.open();
		const configuration = await controlDatabase
			.table(CONTROL_STORE_NAME)
			.get(MAIN_CONFIG_ID);
		controlDatabase.close();
		return configuration;
	}

	function disableDatabaseEnumeration() {
		Object.defineProperty(indexedDB, 'databases', {
			configurable: true,
			value: undefined,
		});

		return () => delete indexedDB.databases;
	}

	it('initializes a fresh control database and UUID-named Garden database', async () => {
		const result = await initialize();
		const configuration = await readConfiguration();

		expect(result.status).toBe('ready');
		expect(result.databaseName).toBe(`solace-garden-data-${UUID_ONE}`);
		expect(configuration).toEqual({
			id: 'main',
			configVersion: 1,
			activeDatabase: result.databaseName,
			activeMediaDatabase: expect.stringMatching(/^solace-media-data-/),
			initialInstallation: expect.objectContaining({
				gardenDatabase: result.databaseName, mediaDatabase: result.mediaDatabaseName,
			}),
			previousDatabase: null,
			recoveryState: null,
		});

		result.close();
	});

	it('initializes and reopens with valid records when native randomUUID is absent on HTTP', async () => {
		const getRandomValues = globalThis.crypto.getRandomValues.bind(globalThis.crypto);
		vi.stubGlobal('crypto', { getRandomValues });
		let first;
		let second;
		try {
			first = await initialize({ randomUUID: undefined });
			expect(first.status).toBe('ready');
			const { collection } = (await first.backupSnapshotSource.capture()).dataset;
			expect(collection).toEqual([{ id: 'main', collectionId: expect.any(String), collectionName: 'My Garden' }]);
			expect(first.databaseName).not.toContain(collection[0].collectionId);
			const note = await first.repositories.notes.create({ text: 'Private regression note', gardenId: null, createdAt: '2026-11-15T12:00:00.000Z', updatedAt: '2026-11-15T12:00:00.000Z' });
			first.close();
			second = await initialize({ randomUUID: undefined });
			expect(second.status).toBe('ready');
			expect(second.databaseName).toBe(first.databaseName);
			expect((await second.backupSnapshotSource.capture()).dataset.collection).toEqual(collection);
			expect(await second.repositories.notes.getById(note.id)).toMatchObject({ text: 'Private regression note' });
		} finally {
			first?.close?.();
			second?.close?.();
			vi.unstubAllGlobals();
		}
	});

	it('requires recovery when Garden data exists without the control database', async () => {
		const databaseName = `solace-garden-data-${UUID_TWO}`;
		createdDatabases.add(databaseName);
		const existingDatabase = createGardenDatabase(databaseName, dependencies);
		await existingDatabase.open();
		await existingDatabase.table('notes').add({
			id: 'existing-note',
			text: 'Keep this record',
			gardenId: null,
			updatedAt: '2026-11-05T12:00:00.000Z',
		});
		existingDatabase.close();

		const randomUUID = vi.fn(() => UUID_ONE);
		const result = await initialize({ randomUUID });

		expect(result).toMatchObject({
			status: 'recovery-required',
			error: { code: 'CONTROL_DATABASE_MISSING' },
		});
		expect(randomUUID).not.toHaveBeenCalled();
		expect((await indexedDB.databases()).map(({ name }) => name)).toEqual([
			databaseName,
		]);

		const reopenedDatabase = createGardenDatabase(databaseName, dependencies);
		await reopenedDatabase.open();
		expect(await reopenedDatabase.table('notes').get('existing-note')).toMatchObject({
			text: 'Keep this record',
		});
		reopenedDatabase.close();
	});

	it('does not leave a database artifact when the existence probe finds no database', async () => {
		expect(await probeDatabaseExists(CONTROL_DATABASE_NAME, dependencies)).toBe(false);
		expect(await indexedDB.databases()).toEqual([]);
	});

	it('fails safely when a missing control database cannot be followed by enumeration', async () => {
		const randomUUID = vi.fn(() => UUID_ONE);
		const restoreEnumeration = disableDatabaseEnumeration();
		let result;

		try {
			result = await initialize({ randomUUID });
		} finally {
			restoreEnumeration();
		}

		expect(result).toMatchObject({
			status: 'recovery-required',
			error: { code: 'DATABASE_DISCOVERY_UNAVAILABLE' },
		});
		expect(randomUUID).not.toHaveBeenCalled();
		expect(await indexedDB.databases()).toEqual([]);
	});

	it('fails safely when database enumeration throws', async () => {
		const databaseName = `solace-garden-data-${UUID_TWO}`;
		createdDatabases.add(databaseName);
		const existingDatabase = createGardenDatabase(databaseName, dependencies);
		await existingDatabase.open();
		await existingDatabase.table('notes').add({
			id: 'preserved-note',
			text: 'Still here after discovery failure',
			gardenId: null,
			updatedAt: '2026-11-05T12:00:00.000Z',
		});
		existingDatabase.close();

		const randomUUID = vi.fn(() => UUID_ONE);
		const discovery = vi
			.spyOn(indexedDB, 'databases')
			.mockRejectedValueOnce(new Error('simulated discovery failure'));
		const result = await initialize({ randomUUID });
		discovery.mockRestore();

		expect(result).toMatchObject({
			status: 'recovery-required',
			error: { code: 'DATABASE_DISCOVERY_UNAVAILABLE' },
		});
		expect(randomUUID).not.toHaveBeenCalled();
		expect((await indexedDB.databases()).map(({ name }) => name)).toEqual([
			databaseName,
		]);

		const reopenedDatabase = createGardenDatabase(databaseName, dependencies);
		await reopenedDatabase.open();
		expect(await reopenedDatabase.table('notes').get('preserved-note')).toMatchObject({
			text: 'Still here after discovery failure',
		});
		reopenedDatabase.close();
	});

	it('creates the Garden stores including recoverable drafts', async () => {
		const result = await initialize();
		const database = createGardenDatabase(result.databaseName, dependencies);
		await database.open();

		expect(database.tables.map(({ name }) => name).sort()).toEqual(
			Object.keys(GARDEN_STORES).sort(),
		);
		for (const table of database.tables) {
			expect(
				table.schema.indexes.map(({ name }) => name).sort(),
			).toEqual(Object.keys(GARDEN_INDEXES[table.name]).sort());
		}

		database.close();
		result.close();
	});

	it('migrates a version 1 Garden database without changing existing Notes', async () => {
		const databaseName = `solace-garden-data-${UUID_TWO}`;
		createdDatabases.add(databaseName);
		const legacy = new Dexie(databaseName, dependencies);
		legacy.version(1).stores(GARDEN_STORES_V1);
		await legacy.open();
		await legacy.table('notes').add({ id: UUID_ONE, text: 'Preserve during migration', gardenId: null, updatedAt: '2026-11-05T12:00:00.000Z' });
		legacy.close();

		const migrated = createGardenDatabase(databaseName, dependencies);
		await migrated.open();
		expect(migrated.verno).toBe(3);
		expect(await migrated.table('notes').get(UUID_ONE)).toMatchObject({ text: 'Preserve during migration' });
		expect(await migrated.table('drafts').toArray()).toEqual([]);
		migrated.close();
	});

	it('opens an existing installation when database enumeration is unavailable', async () => {
		const initial = await initialize();
		const databaseName = initial.databaseName;
		initial.close();

		const firstConnection = createGardenDatabase(databaseName, dependencies);
		await firstConnection.open();
		await firstConnection.table('notes').add({
			id: 'healthy-install-note',
			text: 'Preserved without enumeration',
			gardenId: null,
			updatedAt: '2026-11-05T12:00:00.000Z',
		});
		firstConnection.close();

		const randomUUID = vi.fn(() => UUID_TWO);
		const restoreEnumeration = disableDatabaseEnumeration();
		let restarted;

		try {
			restarted = await initializeDexieStorage({ dependencies, randomUUID });
		} finally {
			restoreEnumeration();
		}

		expect(restarted.status).toBe('ready');
		expect(restarted.databaseName).toBe(databaseName);
		expect(randomUUID).not.toHaveBeenCalled();

		const secondConnection = createGardenDatabase(databaseName, dependencies);
		await secondConnection.open();
		expect(await secondConnection.table('notes').get('healthy-install-note')).toMatchObject({
			text: 'Preserved without enumeration',
		});
		secondConnection.close();
		restarted.close();
	});

	it('opens an existing installation without calling a failing enumerator', async () => {
		const initial = await initialize();
		const databaseName = initial.databaseName;
		initial.close();

		const discovery = vi
			.spyOn(indexedDB, 'databases')
			.mockRejectedValue(new Error('enumeration unavailable'));
		const restarted = await initializeDexieStorage({
			dependencies,
			randomUUID: vi.fn(() => UUID_TWO),
		});
		const discoveryCallCount = discovery.mock.calls.length;
		discovery.mockRestore();

		expect(restarted.status).toBe('ready');
		expect(restarted.databaseName).toBe(databaseName);
		expect(discoveryCallCount).toBe(0);

		restarted.close();
	});

	it('fails safely when the control database existence probe is blocked', async () => {
		const randomUUID = vi.fn(() => UUID_ONE);
		const blockedIndexedDB = {
			open() {
				const request = {};
				queueMicrotask(() => request.onblocked?.());
				return request;
			},
		};
		const result = await initializeDexieStorage({
			dependencies: { indexedDB: blockedIndexedDB, IDBKeyRange },
			randomUUID,
		});

		expect(result).toMatchObject({
			status: 'recovery-required',
			error: { code: 'CONTROL_DATABASE_CHECK_FAILED' },
		});
		expect(randomUUID).not.toHaveBeenCalled();
	});

	it('fails safely when the control database existence probe errors', async () => {
		const randomUUID = vi.fn(() => UUID_ONE);
		const failedIndexedDB = {
			open() {
				const request = {};
				queueMicrotask(() => {
					request.error = new DOMException('Access denied', 'SecurityError');
					request.onerror?.({ preventDefault() {} });
				});
				return request;
			},
		};
		const result = await initializeDexieStorage({
			dependencies: { indexedDB: failedIndexedDB, IDBKeyRange },
			randomUUID,
		});

		expect(result).toMatchObject({
			status: 'recovery-required',
			error: { code: 'CONTROL_DATABASE_CHECK_FAILED' },
		});
		expect(randomUUID).not.toHaveBeenCalled();
	});

	it('requires recovery instead of regenerating a missing identity on ordinary startup', async () => {
		const first = await initialize();
		first.close();
		const db = createGardenDatabase(first.databaseName, dependencies);
		try {
			await db.table('collection').clear();
			expect((await initialize()).status).toBe('recovery-required');
			expect(await db.table('collection').count()).toBe(0);
		} finally {
			db.close();
		}
	});

	it('reuses the active pointer without generating another name', async () => {
		const first = await initialize();
		first.close();

		const randomUUID = vi.fn(() => UUID_TWO);
		const second = await initializeDexieStorage({ dependencies, randomUUID });

		expect(second.status).toBe('ready');
		expect(second.databaseName).toBe(first.databaseName);
		expect(randomUUID).not.toHaveBeenCalled();

		second.close();
	});

	it('persists records after closing and reopening database connections', async () => {
		const result = await initialize();
		result.close();

		const firstConnection = createGardenDatabase(result.databaseName, dependencies);
		await firstConnection.open();
		await firstConnection.table('notes').add({
			id: 'note-1',
			gardenId: null,
			text: 'Persistent note',
			updatedAt: '2026-11-05T12:00:00.000Z',
		});
		firstConnection.close();

		const secondConnection = createGardenDatabase(result.databaseName, dependencies);
		await secondConnection.open();

		expect(await secondConnection.table('notes').get('note-1')).toMatchObject({
			text: 'Persistent note',
		});

		secondConnection.close();
	});

	it('fails safely when the configuration is invalid', async () => {
		const initial = await initialize();
		createdDatabases.add(initial.databaseName);
		initial.close();

		const controlDatabase = createControlDatabase({ dependencies });
		await controlDatabase.open();
		await controlDatabase.table(CONTROL_STORE_NAME).put({
			id: MAIN_CONFIG_ID,
			configVersion: 1,
			activeDatabase: 'not-a-garden-database',
			previousDatabase: null,
			recoveryState: null,
		});
		controlDatabase.close();

		const result = await initialize({ randomUUID: vi.fn(() => UUID_TWO) });

		expect(result).toMatchObject({
			status: 'recovery-required',
			error: { code: 'CONFIGURATION_INVALID' },
		});
		expect(await indexedDB.databases()).toHaveLength(3);
	});

	it('does not replace a missing database referenced by valid configuration', async () => {
		const initial = await initialize();
		const databaseName = initial.databaseName;
		initial.close();
		await new Dexie(databaseName, dependencies).delete();

		const result = await initialize({ randomUUID: vi.fn(() => UUID_TWO) });

		expect(result).toMatchObject({
			status: 'recovery-required',
			error: { code: 'GARDEN_DATABASE_MISSING' },
		});
		expect((await readConfiguration()).activeDatabase).toBe(databaseName);
		expect(await indexedDB.databases()).toEqual([
			expect.objectContaining({ name: CONTROL_DATABASE_NAME }),
			expect.objectContaining({ name: initial.mediaDatabaseName }),
		]);
	});

	it('preserves the active pointer when an existing database fails to open', async () => {
		const initial = await initialize();
		const databaseName = initial.databaseName;
		initial.close();

		const result = await initialize({
			openGarden: vi.fn(async () => {
				throw new Error('simulated open failure');
			}),
		});

		expect(result).toMatchObject({
			status: 'recovery-required',
			error: { code: 'GARDEN_OPEN_FAILED' },
		});
		expect((await readConfiguration()).activeDatabase).toBe(databaseName);
		expect(await indexedDB.databases()).toHaveLength(3);
	});

	it('retries an interrupted first initialization using the same pointer', async () => {
		const interrupted = await initialize({
			openGarden: vi.fn(async () => {
				throw new Error('simulated interruption');
			}),
		});
		const pendingConfiguration = await readConfiguration();
		createdDatabases.add(pendingConfiguration.activeDatabase);

		expect(interrupted).toMatchObject({
			status: 'recovery-required',
			error: { code: 'INITIALIZATION_INCOMPLETE' },
		});
		expect(pendingConfiguration.recoveryState).toMatchObject({
			type: 'initializing',
			databaseName: `solace-garden-data-${UUID_ONE}`,
		});

		const retried = await initialize({ randomUUID: vi.fn(() => UUID_TWO) });

		expect(retried.status).toBe('ready');
		expect(retried.databaseName).toBe(pendingConfiguration.activeDatabase);
		expect((await readConfiguration()).recoveryState).toBeNull();

		retried.close();
	});
	it('reports UUID population failure separately from IndexedDB opening and rolls back creation', async () => {
		const deletion = vi.spyOn(indexedDB, 'deleteDatabase');
		const result = await initialize({ randomUUID() { throw new TypeError('crypto.randomUUID is not a function'); } });
		expect(result.error).toMatchObject({ code: 'CONTROL_OPEN_FAILED', diagnostics: {
			stage: 'configuration-populate-uuid',
			exceptions: expect.arrayContaining([{ name: 'TypeError', message: 'crypto.randomUUID is not a function' }]),
		} });
		expect(await indexedDB.databases()).toEqual([]);
		expect(deletion).not.toHaveBeenCalled();
		deletion.mockRestore();
	});

	it('reports a truly unavailable IndexedDB without creating or deleting anything', async () => {
		const result = await initializeDexieStorage({ dependencies: { indexedDB: {}, IDBKeyRange } });
		expect(result.error).toMatchObject({ code: 'CONTROL_DATABASE_CHECK_FAILED', diagnostics: {
			stage: 'control-existence', exceptions: [{ name: 'Error', message: 'IndexedDB is unavailable.' }],
		} });
		expect(await indexedDB.databases()).toEqual([]);
	});

	it('reports blocked probes without deletion', async () => {
		const deleteDatabase = vi.fn();
		const result = await initializeDexieStorage({ dependencies: { IDBKeyRange, indexedDB: {
			deleteDatabase,
			open() { const request = {}; queueMicrotask(() => request.onblocked()); return request; },
		} } });
		expect(result.error.diagnostics).toMatchObject({ stage: 'control-existence', exceptions: [
			{ name: 'Error', message: 'The database existence check was blocked.' },
		] });
		expect(deleteDatabase).not.toHaveBeenCalled();
	});

	it('preserves valid records when the actual control open fails after a successful probe', async () => {
		const first = await initialize();
		first.close();
		const deletion = vi.spyOn(indexedDB, 'deleteDatabase');
		const originalOpen = indexedDB.open.bind(indexedDB);
		let calls = 0;
		const open = vi.spyOn(indexedDB, 'open').mockImplementation((...args) => {
			if (++calls === 2) throw new DOMException('Access denied', 'SecurityError');
			return originalOpen(...args);
		});
		const result = await initialize();
		open.mockRestore();
		expect(result.error).toMatchObject({ code: 'CONTROL_OPEN_FAILED', diagnostics: { stage: 'control-open' } });
		expect(deletion).not.toHaveBeenCalled();
		expect((await readConfiguration()).activeDatabase).toBe(first.databaseName);
		expect(await indexedDB.databases()).toHaveLength(3);
		deletion.mockRestore();
	});

});

