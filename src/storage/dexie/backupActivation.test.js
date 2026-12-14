import Dexie from 'dexie';
import { IDBFactory, IDBKeyRange } from 'fake-indexeddb';
import { afterEach, beforeAll, beforeEach, expect, it, vi } from 'vitest';
import fixture from '../../../tests/fixtures/sample-data.json';
import { exportBackup } from '../../services/backup/export.js';
import { datasetFingerprint } from '../../services/backup/fingerprint.js';
import { createBackupStaging } from '../backupStaging.js';
import { createControlDatabase } from './controlDatabase.js';
import { createGardenDatabase, databaseExists } from './gardenDatabase.js';
import { initializeDexieStorage } from './initializeDexieStorage.js';

// Isolate the lock namespace along with the IndexedDB factory.
function lockManager() {
	const held = new Map();
	return {
		async request(name, options, callback) {
			if (!callback) return this.request(name, {}, options);
			const owners = held.get(name) ?? new Set();
			held.set(name, owners);
			const lock = { name, mode: options.mode ?? 'exclusive' };
			if (owners.size && (lock.mode === 'exclusive' || [...owners].some(owner => owner.mode === 'exclusive'))) {
				if (options.ifAvailable) return callback(null);
				throw new Error('Unexpected lock contention');
			}
			owners.add(lock);
			try {
				return await callback(lock);
			} finally {
				owners.delete(lock);
			}
		},
	};
}

let file, dependencies, session, control, staging, marker, source;
const read = () => control.table('configuration').get('main');
const update = changes => control.table('configuration').update('main', changes);
const activate = () => session.activateRestore(marker, { authorized: true });
const restart = async () => { session = await session.restart(); };
const exists = name => databaseExists(name, dependencies);
const garden = name => createGardenDatabase(name, dependencies);

beforeAll(async () => {
	const stores = fixture.origins[0].indexedDB.find(db => db.stores.some(store => store.name === 'gardens')).stores;
	const dataset = Object.fromEntries(stores.map(({ name, records }) => [name, records.map(record => record.value)]));
	file = (await exportBackup({ snapshot: { dataset }, storage: { getItem: () => 'false' } })).blob;
});

beforeEach(async () => {
	dependencies = { indexedDB: new IDBFactory(), IDBKeyRange, locks: lockManager() };
	session = await initializeDexieStorage({ dependencies });
	source = session.databaseName;
	control = createControlDatabase({ dependencies });
	await control.open();
	staging = createBackupStaging({ dependencies });
	({ marker } = await staging.prepare(file));
});

afterEach(() => {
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
	expect(datasetFingerprint((await session.backupSnapshotSource.capture()).dataset)).toBe(marker.fingerprint);
	expect(await exists(source)).toBe(false);
	expect(await read()).toMatchObject({ previousDatabase: null, recoveryState: null });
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
