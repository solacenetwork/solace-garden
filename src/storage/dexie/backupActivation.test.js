import * as collections from '../collection.js';
import * as locations from '../../services/locations.js';
import * as gardenTypes from './gardenTypesRepository.js';
import * as snapshots from './backupSnapshot.js';
import Dexie from 'dexie';
import { IDBFactory, IDBKeyRange } from 'fake-indexeddb';
import { afterEach, beforeAll, beforeEach, expect, it, vi } from 'vitest';
import { DEVICE_NAME_KEY, readDeviceName, writeDeviceName } from '../../services/devicePreference.js';
import fixture from '../../../tests/fixtures/sample-data.json';
import { restoreStartup } from '../../services/backup/restoreStartup.js';
import { consumeFlashMessages } from '../../services/flashMessages.js';
import { exportBackup } from '../../services/backup/export.js';
import { datasetFingerprint } from '../../services/backup/fingerprint.js';
import { createBackupStaging } from '../backupStaging.js';
import { createControlDatabase } from './controlDatabase.js';
import { createGardenDatabase, databaseExists } from './gardenDatabase.js';
import { initializeDexieStorage } from './initializeDexieStorage.js';
import { lockManager } from './testLockManager.js';

let file, dataset, dependencies, session, control, staging, marker, source;
const read = () => control.table('configuration').get('main');
const update = changes => control.table('configuration').update('main', changes);
const activate = () => session.activateRestore(marker, { authorized: true });
const restart = async () => { session = await session.restart(); };
const exists = name => databaseExists(name, dependencies);
const garden = name => createGardenDatabase(name, dependencies);

beforeAll(async () => {
	const stores = fixture.origins[0].indexedDB.find(db => db.stores.some(store => store.name === 'gardens')).stores;
	dataset = Object.fromEntries(stores.map(({ name, records }) => [name, records.map(record => record.value)]));
	file = (await exportBackup({ snapshot: { dataset }, storage: { getItem: key => key === DEVICE_NAME_KEY ? 'Source' : 'false' } })).blob;
});

beforeEach(async () => {
	vi.spyOn(collections, 'createCollection').mockReturnValueOnce({
		...dataset.collection[0], collectionName: 'Local Garden',
	});
	dependencies = { indexedDB: new IDBFactory(), IDBKeyRange, locks: lockManager() };
	session = await initializeDexieStorage({ dependencies });
	source = session.databaseName;
	control = createControlDatabase({ dependencies });
	await control.open();
	staging = createBackupStaging({ dependencies });
	({ marker } = await staging.prepare(file));
});

afterEach(() => {
	vi.restoreAllMocks();
	vi.unstubAllGlobals();
	staging.release(marker);
	control.close();
	session.close?.();
});

async function change(name) {
	const db = garden(name);
	try {
		await db.table('gardenTypes').clear();
	} finally {
		db.close();
	}
}

it('requires explicit authorization and live ownership, and refuses competing instances', async () => {
	await expect(session.activateRestore(marker)).rejects.toThrow(/authorization/);
	await expect(session.activateRestore({ ...marker }, { authorized: true })).rejects.toThrow(/ownership/);
	session.close();
	staging.release(marker);
	await staging.discard(marker);
	session = await initializeDexieStorage({ dependencies });
	const other = await initializeDexieStorage({ dependencies });
	({ marker } = await staging.prepare(file));
	try {
		expect(other.status).toBe('ready');
		await expect(activate()).rejects.toThrow(/other Garden/);
		expect((await read()).activeDatabase).toBe(source);
	} finally {
		other.close();
	}
	expect((await session.backupSnapshotSource.capture()).dataset).toBeDefined();
	staging.release(marker);
	await expect(activate()).rejects.toThrow(/ownership/);
});

it('drains a pending write, switches atomically and accepts before cleanup with portable preferences intact', async () => {
	const local = new Map();
	vi.stubGlobal('localStorage', { getItem: key => local.get(key), setItem: (key, value) => local.set(key, value) });
	expect(writeDeviceName('Destination')).toBe(true);
	const rows = (await session.backupSnapshotSource.capture()).dataset;
	const db = garden(source);
	await db.open();
	const row = { id: 'pending' };
	const writing = db.table('notes').add(row);
	expect(await activate()).toEqual({ status: 'restart-required' });
	await writing;
	db.close();
	rows.notes.push(row);
	expect(await read()).toMatchObject({ activeDatabase: marker.databaseName, previousDatabase: source,
		recoveryState: { type: 'activating', sourceFingerprint: datasetFingerprint(rows) } });
	expect(await exists(source)).toBe(true);
	await expect(session.backupSnapshotSource.capture()).rejects.toThrow();
	await restart();
	expect(session).toMatchObject({ status: 'ready', databaseName: marker.databaseName,
		pendingPreferences: { showWelcomeAtStartup: false }, recovery: { status: 'accepted' } });
	const restored = (await session.backupSnapshotSource.capture()).dataset;
	expect(datasetFingerprint(restored)).toBe(marker.fingerprint);
	expect(restored.collection).not.toEqual(rows.collection);
	expect(readDeviceName()).toBe('Destination');
	expect(await exists(source)).toBe(false);
	expect(await read()).toMatchObject({ previousDatabase: null, recoveryState: null });
});

it('rolls back to the original identity if only the staged collection name changes', async () => {
	const original = (await session.backupSnapshotSource.capture()).dataset.collection;
	await activate();
	const db = garden(marker.databaseName);
	try {
		await db.table('collection').update('main', { collectionName: 'Changed' });
	} finally {
		db.close();
	}
	await restart();
	expect(session.recovery.status).toBe('rolled-back');
	expect((await session.backupSnapshotSource.capture()).dataset.collection).toEqual(original);
});

it('rejects changed staging before switching', async () => {
	await change(marker.databaseName);
	await expect(activate()).rejects.toThrow(/Ineligible/);
	expect((await read()).activeDatabase).toBe(source);
});

it('rechecks durable ownership in the switch transaction', async () => {
	await update({ recoveryState: { ...marker, phase: 'discarding' } });
	await expect(activate()).rejects.toThrow(/ownership/);
	expect((await read()).activeDatabase).toBe(source);
});

it('reconciles interrupted staging without promotion', async () => {
	staging.release(marker);
	await restart();
	expect(session.databaseName).toBe(source);
	expect(await exists(marker.databaseName)).toBe(false);
	expect((await read()).recoveryState).toBeNull();
});

it('checks fingerprints before catalog seeding can mask damage and rolls back', async () => {
	await activate();
	await change(marker.databaseName);
	await restart();
	expect(session).toMatchObject({ databaseName: source, recovery: { status: 'rolled-back' } });
	expect((await read()).pendingPreferences).toBeUndefined();
	expect(await exists(marker.databaseName)).toBe(true);
});

it('fails closed when neither copy verifies without creating missing data', async () => {
	await activate();
	await garden(marker.databaseName).delete();
	await change(source);
	await restart();
	expect(session.status).toBe('recovery-required');
	expect(await exists(marker.databaseName)).toBe(false);
	expect((await read()).recoveryState.type).toBe('activating');
});

it('preserves changed previous data and never rolls back accepted activation', async () => {
	await activate();
	await change(source);
	await restart();
	expect(session.recovery.status).toBe('cleanup-pending');
	expect(await exists(source)).toBe(true);
	session.close();
	await garden(marker.databaseName).delete();
	await restart();
	expect(session.status).toBe('recovery-required');
	expect((await read()).activeDatabase).toBe(marker.databaseName);
});

it('retries cleanup after a blocked delete without rejecting subsequent edits', async () => {
	await activate();
	const blocker = await new Promise(resolve => {
		const request = dependencies.indexedDB.open(source);
		request.onsuccess = () => resolve(request.result);
	});
	try {
		await restart();
		expect(session.recovery.status).toBe('cleanup-pending');
		expect((await read()).previousDatabase).toBe(source);
	} finally {
		blocker.close();
	}
	const edited = garden(marker.databaseName);
	await edited.table('notes').clear();
	edited.close();
	await restart();
	expect(session.databaseName).toBe(marker.databaseName);
	expect((await read()).previousDatabase).toBeNull();
	expect(await exists(source)).toBe(false);
});

it('requires exclusive recovery even after process interruption', async () => {
	await activate();
	dependencies.locks = undefined;
	await restart();
	expect(session.status).toBe('recovery-required');
	expect((await read()).recoveryState.type).toBe('activating');
});

it('preserves even an identical replacement after interrupted deletion', async () => {
	await activate();
	const config = await read();
	await update({ recoveryState: { ...config.recoveryState, type: 'cleanup-pending', deleting: true } });
	await restart();
	expect(session.recovery.status).toBe('cleanup-pending');
	expect(await exists(source)).toBe(true);
});

it('refuses activation without Web Locks and leaves staging intact', async () => {
	session.close();
	dependencies.locks = undefined;
	session = await initializeDexieStorage({ dependencies });
	await expect(activate()).rejects.toThrow(/access unavailable/);
	expect(await read()).toMatchObject({ activeDatabase: source, recoveryState: marker });
});

it('does not discard staging if its original is missing', async () => {
	session.close();
	staging.release(marker);
	await garden(source).delete();
	await restart();
	expect(session.status).toBe('recovery-required');
	expect(await exists(marker.databaseName)).toBe(true);
	expect(await exists(source)).toBe(false);
});

it('rejects contradictory previous pointers before recovery', async () => {
	await activate();
	await update({ previousDatabase: marker.databaseName });
	await restart();
	expect(session.status).toBe('recovery-required');
	expect(await exists(source)).toBe(true);
	expect(await exists(marker.databaseName)).toBe(true);
});

it('keeps acceptance durable and retries a terminal deletion failure on restart', async () => {
	await activate();
	const failed = vi.spyOn(Dexie.prototype, 'delete').mockRejectedValueOnce(new Error('delete failed'));
	try {
		await restart();
		expect(session.recovery.status).toBe('cleanup-pending');
		expect(await exists(source)).toBe(true);
	} finally {
		failed.mockRestore();
	}
	await restart();
	expect(session.databaseName).toBe(marker.databaseName);
	expect(await exists(source)).toBe(false);
	expect((await read()).recoveryState).toBeNull();
});

it.each([
	['Location', locations, 'createLocationsService', 'LOCATION_INITIALIZATION_FAILED'],
	['Garden Type', gardenTypes, 'seedGardenTypes', 'GARDEN_TYPE_INITIALIZATION_FAILED'],
	['session', snapshots, 'createBackupSnapshotSource', 'GARDEN_OPEN_FAILED'],
])('retains the original across repeated %s initialization failures after acceptance', async (_, module, method, code) => {
	await activate();
	const interrupt = () => { throw new Error('Initialization failed'); };
	const fail = vi.spyOn(module, method).mockImplementation(
		module === locations ? () => ({ ensureDefault: interrupt }) : interrupt,
	);
	const deletion = vi.spyOn(Dexie.prototype, 'delete');
	try {
		// Exercise both the first accepted startup and a Cleanup pending retry.
		for (let attempt = 0; attempt < 2; attempt++) {
			session = await initializeDexieStorage({ dependencies });
			expect(session).toMatchObject({ status: 'recovery-required', error: { code } });
			const config = await read();
			expect(config).toMatchObject({
				activeDatabase: marker.databaseName,
				previousDatabase: source,
				recoveryState: { type: 'cleanup-pending' },
				pendingPreferences: { showWelcomeAtStartup: false },
			});
			expect(config.recoveryState.deleting).toBeUndefined();
			expect(await exists(source)).toBe(true);
			expect(deletion).not.toHaveBeenCalled();
		}
	} finally {
		fail.mockRestore();
		deletion.mockRestore();
	}
	session = await initializeDexieStorage({ dependencies });
	expect(session).toMatchObject({ status: 'ready', databaseName: marker.databaseName, recovery: { status: 'accepted' } });
	expect(await exists(source)).toBe(false);
});

it('reports whether activation failure requires restart based on the actual session lifetime', async () => {
	await expect(session.activateRestore(marker)).rejects.toMatchObject({ restartRequired: false });
	await expect(session.activateRestore({ ...marker }, { authorized: true })).rejects.toMatchObject({ restartRequired: false });
	expect((await session.backupSnapshotSource.capture()).dataset).toBeDefined();

	await change(marker.databaseName);
	await expect(activate()).rejects.toMatchObject({ restartRequired: true, cause: expect.any(Error) });
	await expect(session.backupSnapshotSource.capture()).rejects.toThrow();
	expect((await read()).activeDatabase).toBe(source);
	await restart();
	expect(session).toMatchObject({ status: 'ready', databaseName: source });
});

it('requires restart if an early rejection also loses the session lock', async () => {
	const request = dependencies.locks.request.bind(dependencies.locks);
	dependencies.locks.request = async (name, options, callback) => {
		if (options.mode === 'shared') throw new Error('Lock reacquisition failed');
		return request(name, options, callback);
	};
	await expect(session.activateRestore({ ...marker }, { authorized: true })).rejects.toMatchObject({
		restartRequired: true, message: 'Lock reacquisition failed',
	});
	await expect(session.backupSnapshotSource.capture()).rejects.toThrow();
	expect((await read()).activeDatabase).toBe(source);
});

it.each([true, false])('acknowledges accepted Welcome preference once even when saving returns %s', async saved => {
	await activate();
	await restart();
	const apply = vi.fn(() => saved);
	const results = await Promise.all([session.acknowledgeRestore(apply), session.acknowledgeRestore(apply)]);
	expect(results.filter(Boolean)).toEqual([{ applied: saved }]);
	expect(apply).toHaveBeenCalledExactlyOnceWith(false);
	expect((await read()).pendingPreferences).toBeUndefined();
	await restart();
	expect(session.pendingPreferences).toBeUndefined();
	expect(session.databaseName).toBe(marker.databaseName);
});

it('delivers verified record warnings once through the startup destination', async () => {
	await activate();
	await restart();
	const history = { replaceState: vi.fn() };
	expect(await restoreStartup(session, history)).toBe(true);
	expect(history.replaceState).toHaveBeenCalledWith(null, '', '/settings');
	const messages = consumeFlashMessages('/settings');
	expect(messages.filter(item => item.type === 'success')).toHaveLength(1);
	expect(messages.filter(item => item.message.includes('Review these restored records'))).toHaveLength(1);
	await restart();
	expect(await restoreStartup(session, history)).toBe(false);
	expect(consumeFlashMessages('/settings')).toEqual([]);
});

it('blocks a different collection before session closure even with generic restore authorization', async () => {
	staging.release(marker);
	await staging.discard(marker);
	const snapshot = await session.backupSnapshotSource.capture();
	snapshot.dataset.collection[0] = collections.createCollection();
	({ marker } = await staging.prepare((await exportBackup({ snapshot })).blob));
	const before = await read();
	await expect(activate()).rejects.toMatchObject({ code: 'COLLECTION_MISMATCH', restartRequired: false });
	expect(await read()).toEqual(before);
	expect((await session.backupSnapshotSource.capture()).dataset.collection).not.toEqual(snapshot.dataset.collection);
});

it('moves the registry atomically with the Garden pointer and restores it on rollback', async () => {
	const registry = control.table('collectionRegistry');
	const before = await registry.toArray();
	const media = session.mediaDatabaseName;
	await activate();
	expect((await read()).activeMediaDatabase).toBe(media);
	expect(await registry.toArray()).toEqual([{ ...before[0], gardenDatabase: marker.databaseName }]);
	await change(marker.databaseName);
	await restart();
	expect(session.mediaDatabaseName).toBe(media);
	expect(await registry.toArray()).toEqual(before);
});

it('accepts Garden alone when registered Media disappears before activation', async () => {
	const media = session.mediaDatabaseName;
	await new Dexie(media, dependencies).delete();
	await activate();
	expect((await read()).activeMediaDatabase).toBeNull();
	await restart();
	expect(session).toMatchObject({ status: 'ready', mediaDatabaseName: null, recovery: { status: 'accepted' } });
	expect(await exists(media)).toBe(false);
	expect(await control.table('collectionRegistry').toArray()).toMatchObject([
		{ gardenDatabase: marker.databaseName, mediaDatabase: media },
	]);
});

it.each(['staging', 'activation', 'acceptance'])('blocks %s with ambiguous control ownership', async phase => {
	if (phase === 'staging') await staging.discard(marker);
	if (phase === 'acceptance') await activate();
	const configuration = control.table('configuration');
	const before = await read();
	const claims = await control.table('collectionRegistry').toArray();
	await configuration.add({ ...before, id: 'another' });
	if (phase === 'staging') await expect(staging.prepare(file)).rejects.toThrow();
	if (phase === 'activation') await expect(activate()).rejects.toThrow(/Ambiguous/);
	if (phase === 'acceptance') {
		await restart();
		expect(session.status).toBe('recovery-required');
	}
	expect(await read()).toEqual(before);
	expect(await control.table('collectionRegistry').toArray()).toEqual(claims);
	expect(await exists(source)).toBe(true);
	expect(await exists(before.activeMediaDatabase)).toBe(true);
});
