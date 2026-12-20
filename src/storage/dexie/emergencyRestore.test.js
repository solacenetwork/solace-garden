import * as collections from '../collection.js';
import { IDBFactory, IDBKeyRange } from 'fake-indexeddb';
import { afterEach, beforeAll, beforeEach, expect, it, vi } from 'vitest';
import { readDeviceName, writeDeviceName } from '../../services/devicePreference.js';
import fixture from '../../../tests/fixtures/sample-data.json';
import { exportBackup } from '../../services/backup/export.js';
import { datasetFingerprint } from '../../services/backup/fingerprint.js';
import * as databases from './restoreDatabase.js';
import * as drafts from '../../services/draftAutosave.js';
import { createBackupStaging } from '../backupStaging.js';
import { createControlDatabase } from './controlDatabase.js';
import { createGardenDatabase, databaseExists, openGardenDatabase } from './gardenDatabase.js';
import { initializeDexieStorage } from './initializeDexieStorage.js';
import { lockManager } from './testLockManager.js';

let file, dataset, dependencies, session, failure, source, control, ask;
const start = () => initializeDexieStorage({ dependencies });
const main = () => control.table('configuration').get('main');
const restore = options => failure.resetAndRestore(file, { ask, ...options });
const exists = name => databaseExists(name, dependencies);

beforeAll(async () => {
	const stores = fixture.origins[0].indexedDB.find(db => db.stores.some(store => store.name === 'gardens')).stores;
	dataset = Object.fromEntries(stores.map(({ name, records }) => [name, records.map(record => record.value)]));
	file = (await exportBackup({ snapshot: { dataset }, storage: { getItem: () => 'false' } })).blob;
});

beforeEach(async () => {
	vi.spyOn(collections, 'createCollection').mockReturnValueOnce({
		...dataset.collection[0], collectionName: 'Local Garden',
	});
	dependencies = { indexedDB: new IDBFactory(), IDBKeyRange, locks: lockManager() };
	session = await start();
	source = session.databaseName;
	session.close();
	control = createControlDatabase({ dependencies });
	await control.open();
	await control.table('configuration').delete('main');
	failure = await start();
	ask = vi.fn(async () => true);
});

afterEach(() => {
	session.close?.();
	control.close();
	vi.restoreAllMocks();
	vi.unstubAllGlobals();
});

it('binds one confirmation to fresh validation, activates, then accepts and delivers preferences once', async () => {
	const local = new Map();
	vi.stubGlobal('localStorage', { getItem: key => local.get(key), setItem: (key, value) => local.set(key, value) });
	expect(writeDeviceName('Destination')).toBe(true);
	const progress = [];
	const settle = vi.spyOn(drafts, 'settleDraftSaves');
	ask.mockImplementation(async (kind, details) => {
		expect(kind).toBe('reset-and-restore');
		expect(details.report.valid).toBe(true);
		expect(details.storage.status).toBe('unavailable');
		expect(details.warnings.at(-1).code).toBe('ESTIMATE_UNAVAILABLE');
		expect(await exists(source)).toBe(true);
		details.report.configuration.preferences.showWelcomeAtStartup = true;
		vi.spyOn(file, 'slice').mockImplementation(() => { throw new Error('Archive changed'); });
		return true;
	});
	const media = session.mediaDatabaseName;
	const result = await restore({ onProgress: phase => progress.push(phase) });
	expect(result.status).toBe('restart-required');
	expect(ask).toHaveBeenCalledTimes(1);
	expect(settle).not.toHaveBeenCalled();
	expect(progress).toEqual(['validate', 'estimate', 'storage-check', 'reset', 'write', 'verify', 'activate']);
	const { previousDatabase, recoveryState } = await main();
	expect(recoveryState).toMatchObject({ type: 'activating', fingerprint: datasetFingerprint(dataset) });
	expect(await exists(source)).toBe(false);
	expect(await exists(previousDatabase)).toBe(true);
	session = await start();
	expect(session.recovery.status).toBe('accepted');
	expect(session.mediaDatabaseName).toBe(media);
	expect(await control.table('collectionRegistry').toArray()).toEqual([{
		collectionId: dataset.collection[0].collectionId, gardenDatabase: session.databaseName, mediaDatabase: media,
	}]);
	expect(datasetFingerprint((await session.backupSnapshotSource.capture()).dataset)).toBe(datasetFingerprint(dataset));
	expect(await exists(previousDatabase)).toBe(false);
	const apply = vi.fn(() => true);
	await session.acknowledgeRestore(apply);
	await session.acknowledgeRestore(apply);
	expect(apply).toHaveBeenCalledExactlyOnceWith(false);
	expect(readDeviceName()).toBe('Destination');
	const exported = await exportBackup({ source: session.backupSnapshotSource });
	expect(exported.manifest).toMatchObject({
		collectionId: dataset.collection[0].collectionId, collectionName: dataset.collection[0].collectionName,
		sourceDeviceName: 'Destination',
	});
});

it('rejects invalid archives before asking or mutating storage', async () => {
	await expect(failure.resetAndRestore(new Blob(['bad']), { ask })).rejects.toMatchObject({
		code: 'INVALID_BACKUP', phase: 'before-reset', restartRequired: false, report: { valid: false },
	});
	expect(ask).not.toHaveBeenCalled();
	expect(await main()).toBeUndefined();
	expect(await exists(source)).toBe(true);
});

it.each([false, true])('keeps insufficient-capacity consent separate from reset consent (%s)', async proceed => {
	vi.stubGlobal('navigator', { storage: { estimate: async () => ({ quota: 100, usage: 99 }) } });
	ask.mockResolvedValueOnce(proceed);
	const result = await restore();
	expect(ask.mock.calls.map(([kind]) => kind)).toEqual(proceed ? ['quota', 'reset-and-restore'] : ['quota']);
	expect(result.status).toBe(proceed ? 'restart-required' : 'cancelled');
	expect(await exists(source)).toBe(!proceed);
});

it.each(['decline', 'storage-check', 'missing consent'])('cancels before reset on %s', async reason => {
	const controller = new AbortController();
	if (reason === 'decline') ask.mockResolvedValue('yes');
	const result = await restore({
		ask: reason === 'missing consent' ? undefined : ask, signal: controller.signal,
		onProgress(phase) { if (phase === reason) controller.abort(); },
	});
	expect(result.status).toBe('cancelled');
	expect(await main()).toBeUndefined();
	expect(await exists(source)).toBe(true);
});

it('refuses an existing session before crossing the destructive boundary', async () => {
	await dependencies.locks.request('solace-garden-sessions', { mode: 'shared' }, async () => {
		await expect(restore()).rejects.toMatchObject({ code: 'EXCLUSIVE_ACCESS_REQUIRED', phase: 'before-reset' });
	});
	expect(await exists(source)).toBe(true);
});

it('keeps admission, sessions and staging exclusive through activation and ignores late cancellation', async () => {
	const controller = new AbortController();
	const attempts = [];
	const result = await restore({ signal: controller.signal, onProgress(phase) {
		if (phase === 'reset') controller.abort();
		if (!['reset', 'write', 'verify', 'activate'].includes(phase)) return;
		for (const name of ['admission', 'sessions', 'staging']) {
			attempts.push(dependencies.locks.request('solace-garden-' + name, { mode: 'shared', ifAvailable: true }, lock => lock));
		}
	} });
	expect(result.status).toBe('restart-required');
	expect(await Promise.all(attempts)).toEqual(Array(12).fill(null));
});

it('reports interrupted reset separately and allows newly authorized recovery', async () => {
	const remove = dependencies.indexedDB.deleteDatabase.bind(dependencies.indexedDB);
	const spy = vi.spyOn(dependencies.indexedDB, 'deleteDatabase').mockImplementation(name => {
		if (name === source) throw new Error('Interrupted');
		return remove(name);
	});
	await expect(restore()).rejects.toMatchObject({ phase: 'during-reset', restartRequired: true });
	spy.mockRestore();
	failure = await start();
	expect(failure.status).toBe('recovery-required');
	expect((await restore()).status).toBe('restart-required');
});

it.each(['quota', 'readback', 'tamper'])('retains fresh storage for a later restore after %s failure', async fault => {
	const original = databases.restoreDatabase;
	vi.spyOn(databases, 'restoreDatabase').mockImplementation(db => {
		const database = original(db);
		if (!db.name.startsWith('solace-garden-data-')) return database;
		return {
			...database,
			async write(rows, signal) {
				if (fault === 'quota') throw new DOMException('Full', 'QuotaExceededError');
				await database.write(rows, signal);
			},
			async read() {
				const rows = await database.read();
				if (fault === 'readback') rows.gardens.length = 0;
				// Change durable records after the successful comparison snapshot.
				if (fault === 'tamper' && rows.gardens.length) await db.table('gardens').clear();
				return rows;
			},
		};
	});
	await expect(restore()).rejects.toMatchObject({
		phase: 'after-reset', restartRequired: true,
		code: { quota: 'STAGING_QUOTA', readback: 'STAGING_MISMATCH', tamper: 'EMERGENCY_RESTORE_FAILED' }[fault],
	});
	vi.restoreAllMocks();
	if (fault === 'tamper') expect((await main()).recoveryState.type).toBe('staging');
	session = await start();
	expect(session.status).toBe('ready');
	expect(session.databaseName).not.toBe(source);
	expect((await session.backupSnapshotSource.capture()).dataset.gardens).toEqual([]);
	expect((await main()).recoveryState).toBeNull();
	const staging = createBackupStaging({ dependencies });
	const { marker } = await staging.prepare(file);
	await session.activateRestore(marker, { authorized: true });
	staging.release(marker);
	session = await session.restart();
	expect(session.recovery.status).toBe('accepted');
});

it('rolls back an interrupted activation to the fresh installation if the target changes', async () => {
	await restore();
	const { activeDatabase, previousDatabase } = await main();
	const db = createGardenDatabase(activeDatabase, dependencies);
	await db.table('gardens').clear();
	db.close();
	session = await start();
	expect(session).toMatchObject({ status: 'ready', databaseName: previousDatabase, recovery: { status: 'rolled-back' } });
	expect(session.pendingPreferences).toBeUndefined();
});

it('recovers interrupted first-run setup without staging or silently retrying the archive', async () => {
	failure = await initializeDexieStorage({ dependencies, openGarden: async () => { throw new Error('Interrupted'); } });
	await expect(restore()).rejects.toMatchObject({ phase: 'during-reset', restartRequired: true });
	const config = await main();
	expect(config.recoveryState.type).toBe('initializing');
	session = await start();
	expect(session.databaseName).toBe(config.activeDatabase);
	expect((await session.backupSnapshotSource.capture()).dataset.gardens).toEqual([]);
});

it('rechecks stale recovery state after authorization', async () => {
	ask.mockImplementation(async () => {
		await control.table('configuration').put({ id: 'main', changed: true });
		return true;
	});
	await expect(restore()).rejects.toMatchObject({ phase: 'before-reset', code: 'RECOVERY_CHANGED' });
	expect(await exists(source)).toBe(true);
	expect(await main()).toEqual({ id: 'main', changed: true });
});

it('never clears a replacement control marker during fresh session initialization', async () => {
	failure = await initializeDexieStorage({ dependencies, async openGarden(name, options) {
		const db = await openGardenDatabase(name, options);
		await control.table('configuration').put({ id: 'main', changed: true });
		return db;
	} });
	await expect(restore()).rejects.toMatchObject({ phase: 'during-reset', restartRequired: true });
	expect(await main()).toEqual({ id: 'main', changed: true });
});

it('detects a different collection before destructive reset even without a main record', async () => {
	const snapshot = { dataset: structuredClone(dataset) };
	snapshot.dataset.collection[0] = collections.createCollection();
	const other = await exportBackup({ snapshot });
	const claims = await control.table('collectionRegistry').toArray();
	await expect(failure.resetAndRestore(other.blob, { ask })).rejects.toMatchObject({
		code: 'COLLECTION_MISMATCH', phase: 'before-reset', restartRequired: false,
	});
	expect(await exists(source)).toBe(true);
	expect(await main()).toBeUndefined();
	expect(await control.table('collectionRegistry').toArray()).toEqual(claims);
});
