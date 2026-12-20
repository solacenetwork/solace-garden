import { IDBFactory, IDBKeyRange } from 'fake-indexeddb';
import { afterEach, beforeAll, beforeEach, expect, it, vi } from 'vitest';
import fixture from '../../../tests/fixtures/sample-data.json';
import { createBackupStaging } from '../../storage/backupStaging.js';
import { createStagingAdapter } from '../../storage/dexie/backupStaging.js';
import { createControlDatabase } from '../../storage/dexie/controlDatabase.js';
import { createGardenDatabase, databaseExists } from '../../storage/dexie/gardenDatabase.js';
import { initializeDexieStorage } from '../../storage/dexie/initializeDexieStorage.js';
import { exportBackup } from './export.js';
import { BackupValidator } from './validator.js';
import { datasetFingerprint } from './fingerprint.js';
import { createStagingService } from './staging.js';

let dependencies, active, control, initial, baseline, file, payloadBytes, estimate, staging;
const config = () => control.table('configuration').get('main');
const setMarker = recoveryState => control.table('configuration').update('main', { recoveryState });
const names = async () => (await dependencies.indexedDB.databases()).map(db => db.name).sort();

beforeAll(async () => {
	const stores = fixture.origins[0].indexedDB.find(db => db.stores.some(store => store.name === 'gardens')).stores;
	const dataset = Object.fromEntries(stores.map(({ name, records }) => [name, records.map(record => record.value)]));
	file = (await exportBackup({ snapshot: { dataset }, storage: { getItem: () => 'false' } })).blob;
	payloadBytes = (await BackupValidator.validate(file)).statistics.payloadBytes;
});

beforeEach(async () => {
	dependencies = { indexedDB: new IDBFactory(), IDBKeyRange };
	active = await initializeDexieStorage({ dependencies });
	control = createControlDatabase({ dependencies });
	await control.open();
	initial = await config();
	baseline = (await active.backupSnapshotSource.capture()).dataset;
	estimate = vi.fn(async () => ({ quota: 100 + 2 * payloadBytes, usage: 100 }));
	staging = createBackupStaging({ dependencies, estimate });
	vi.stubGlobal('localStorage', { setItem: vi.fn(), removeItem: vi.fn(), clear: vi.fn() });
});

afterEach(async () => {
	try {
		expect(await config()).toEqual({ ...initial, recoveryState: expect.toBeOneOf([null, expect.any(Object)]) });
		expect((await active.backupSnapshotSource.capture()).dataset).toEqual(baseline);
		for (const method of Object.values(localStorage)) expect(method).not.toHaveBeenCalled();
	} finally {
		control.close();
		active.close();
		vi.unstubAllGlobals();
	}
});

it('verifies the selected archive in a separate production database and keeps the active session on restart', async () => {
	const result = await staging.prepare(file);
	const { marker } = result;
	expect(result.storage).toMatchObject({ status: 'sufficient', requiredBytes: payloadBytes * 2 });
	expect(result.comparison.equal).toBe(true);
	expect(result.comparison.counts.gardens).toBeGreaterThan(0);
	expect(result.warnings.map(issue => issue.code)).toEqual(['STALE_TEMPLATE_LOCATION']);
	expect(marker.databaseName).toMatch(/^solace-garden-data-/);
	expect(marker.phase).toBe('verified');
	const restarted = await initializeDexieStorage({ dependencies });
	expect(restarted.databaseName).toBe(active.databaseName);
	restarted.close();
	const recovery = createBackupStaging({ dependencies });
	expect(await recovery.inspect()).toEqual(marker);
	await expect(recovery.prepare(file)).rejects.toThrow(/pending/);
	await expect(recovery.discard({ ...marker, databaseName: active.databaseName })).rejects.toThrow(/ownership/);
	await recovery.discard(marker);
	expect(await config()).toEqual(initial);
	expect(await names()).toEqual(['solace-config', active.databaseName, active.mediaDatabaseName]);
});

it('requires explicit continuation and validates the newly supplied bytes before estimating again', async () => {
	const service = createBackupStaging({ dependencies, estimate, multiplier: 3 });
	expect(await service.prepare(file)).toMatchObject({ status: 'confirmation-required',
		storage: { status: 'insufficient', requiredBytes: payloadBytes * 3 } });
	expect(await config()).toEqual(initial);
	expect(await names()).toHaveLength(3);
	await expect(service.prepare(new Blob(['bad']), { continueIfInsufficient: true })).rejects.toMatchObject({ code: 'INVALID_BACKUP' });
	expect(estimate).toHaveBeenCalledTimes(1);
	const result = await service.prepare(file, { continueIfInsufficient: true });
	expect(result.status).toBe('verified');
	await service.discard(result.marker);
});

it.each([undefined, { quota: NaN, usage: 1 }, new Error('denied')])('warns and continues without a usable estimate %s', async value => {
	if (value instanceof Error) estimate.mockRejectedValue(value);
	else estimate.mockResolvedValue(value);
	const result = await staging.prepare(file);
	expect(result.warnings.at(-1).code).toBe('ESTIMATE_UNAVAILABLE');
	await staging.discard(result.marker);
});

it.each(['quota', 'cancel', 'mismatch'])('discards owned staging on %s', async fault => {
	const controller = new AbortController();
	const adapter = createStagingAdapter(dependencies);
	const service = createStagingService({
		...adapter,
		stage: (signal, fingerprint, verify) => adapter.stage(signal, fingerprint, db => verify({
			...db,
			async write(dataset, signal) {
				expect((await config()).recoveryState).toMatchObject({ phase: 'owned', fingerprint: datasetFingerprint(dataset) });
				if (fault === 'quota') throw new DOMException('full', 'QuotaExceededError');
				await db.write(dataset, signal);
				if (fault === 'cancel') controller.abort();
			},
			async read() {
				const rows = await db.read();
				rows.locations.length = 0;
				return rows;
			},
		})),
	}, { estimate });
	await expect(service.prepare(file, { signal: controller.signal })).rejects.toMatchObject(
		fault === 'cancel' ? { name: 'AbortError' } : { code: fault === 'quota' ? 'STAGING_QUOTA' : 'STAGING_MISMATCH' });
	expect(await config()).toEqual(initial);
	expect(await names()).toHaveLength(3);
});

it('rejects uncertain ownership, recovers interrupted writes and clears missing targets without sweeping', async () => {
	const { marker } = await staging.prepare(file);
	const unrelated = createGardenDatabase('solace-garden-sandbox-unrelated', dependencies);
	await unrelated.open();
	unrelated.close();
	expect(staging.release(marker)).toBe(true);
	await setMarker({ ...marker, phase: 'reserved' });
	expect(await staging.discard(await staging.inspect())).toMatchObject({ status: 'abandoned' });
	expect(await databaseExists(marker.databaseName, dependencies)).toBe(true);
	await setMarker({ ...marker, phase: 'owned' });
	await expect(staging.discard(marker)).rejects.toThrow(/ownership/);
	await staging.discard(await staging.inspect());
	await setMarker({ ...marker, phase: 'reserved' });
	await staging.discard(await staging.inspect());
	expect(await config()).toEqual(initial);
	expect(await databaseExists(unrelated.name, dependencies)).toBe(true);
});

it('records blocked deletion, avoids duplicate requests and observes eventual success', async () => {
	const { marker } = await staging.prepare(file);
	const remove = vi.spyOn(dependencies.indexedDB, 'deleteDatabase');
	const blocker = await new Promise(resolve => {
		const request = dependencies.indexedDB.open(marker.databaseName);
		request.onsuccess = () => resolve(request.result);
	});
	try {
		const result = await staging.discard(marker);
		expect(result.status).toBe('pending');
		expect(result.marker.phase).toBe('discarding');
		expect(await staging.inspect()).toEqual(result.marker);
		await expect(staging.discard(marker)).rejects.toThrow(/ownership/);
		expect(await createBackupStaging({ dependencies }).discard(result.marker)).toEqual(result);
		expect(remove).toHaveBeenCalledTimes(1);
	} finally {
		blocker.close();
	}
	await vi.waitFor(async () => expect(await config()).toEqual(initial));
	expect(await databaseExists(marker.databaseName, dependencies)).toBe(false);
});

it('refuses to delete the active database even when the durable marker targets it', async () => {
	const { marker } = await staging.prepare(file);
	const forged = { ...marker, databaseName: active.databaseName, operationId: active.databaseName.slice(-36) };
	await setMarker(forged);
	await expect(staging.discard(forged)).rejects.toThrow(/unavailable/);
	await setMarker(marker);
	await staging.discard(marker);
});

it('cancels during estimation before touching staging storage', async () => {
	const controller = new AbortController();
	estimate.mockImplementation(() => controller.abort());
	await expect(staging.prepare(file, { signal: controller.signal })).rejects.toMatchObject({ name: 'AbortError' });
	expect(await config()).toEqual(initial);
	expect(await names()).toHaveLength(3);
});

it('fingerprints by ID and property name while preserving array order, fields, nulls and signed zero', () => {
	const dataset = { ...baseline, notes: [{ id: 'b', fields: [1, null] }, { id: 'a', count: 0 }] };
	const expected = datasetFingerprint(dataset);
	expect(expected).toMatch(/^sha256:[a-f0-9]{64}$/);
	expect(datasetFingerprint({ ...dataset, notes: [{ count: 0, id: 'a' }, { fields: [1, null], id: 'b' }] })).toBe(expected);
	for (const change of [{ fields: [null, 1] }, { fields: [1] }, { extra: null }]) {
		expect(datasetFingerprint({ ...dataset, notes: [{ ...dataset.notes[0], ...change }, dataset.notes[1]] })).not.toBe(expected);
	}
	dataset.notes[1].count = -0;
	expect(datasetFingerprint(dataset)).not.toBe(expected);
	dataset.notes[1].value = undefined;
	expect(() => datasetFingerprint(dataset)).toThrow();
});

it('retains the creation connection until release and verifies recovered contents', async () => {
	const { marker } = await staging.prepare(file);
	const open = vi.spyOn(dependencies.indexedDB, 'open');
	expect(staging.release({ ...marker, fingerprint: 'wrong' })).toBe(false);
	expect(await staging.discard(marker)).toEqual({ status: 'discarded' });
	expect(open.mock.calls.some(([name]) => name === marker.databaseName)).toBe(false);
	const next = await staging.prepare(file);
	expect(staging.release(next.marker)).toBe(true);
	expect(staging.release(next.marker)).toBe(false);
	expect(await staging.discard(next.marker)).toEqual({ status: 'discarded' });
});

it.each(['owned', 'verified', 'discarding'])('preserves a same-schema replacement in %s and permits another restore', async phase => {
	const { marker } = await staging.prepare(file);
	if (phase !== 'verified') staging.release(marker);
	await setMarker({ ...marker, phase });
	const replacement = createGardenDatabase(marker.databaseName, dependencies);
	await replacement.delete();
	await replacement.open();
	try {
		await replacement.table('notes').add({ id: 'independent' });
		const result = await staging.discard(await staging.inspect());
		expect(result).toMatchObject({ status: 'abandoned', warnings: [{ code: 'STAGING_PRESERVED' }],
			diagnostics: { databaseName: marker.databaseName, phase,
				reason: phase === 'discarding' ? 'DELETE_UNCONFIRMED' : 'FINGERPRINT_MISMATCH' } });
		expect(await config()).toEqual(initial);
		const next = await staging.prepare(file);
		await staging.discard(next.marker);
		expect(await replacement.table('notes').get('independent')).toEqual({ id: 'independent' });
	} finally {
		replacement.close();
	}
});

it.each(['EMPTY_TARGET', 'UNEXPECTED_SCHEMA', 'MISSING_FINGERPRINT', 'FINGERPRINT_MISMATCH'])('abandons interrupted ownership on %s', async reason => {
	const { marker } = await staging.prepare(file);
	staging.release(marker);
	const owned = { ...marker, phase: 'owned' };
	if (reason === 'MISSING_FINGERPRINT') delete owned.fingerprint;
	if (reason === 'FINGERPRINT_MISMATCH') owned.fingerprint = 'sha256:' + '0'.repeat(64);
	await setMarker(owned);
	if (reason === 'EMPTY_TARGET' || reason === 'UNEXPECTED_SCHEMA') {
		const db = createGardenDatabase(marker.databaseName, dependencies);
		await db.delete();
		if (reason === 'EMPTY_TARGET') {
			await db.open();
			db.close();
		} else {
			await new Promise(resolve => {
				const request = dependencies.indexedDB.open(marker.databaseName, 1);
				request.onupgradeneeded = () => request.result.createObjectStore('other');
				request.onsuccess = () => { request.result.close(); resolve(); };
			});
		}
	}
	expect(await staging.discard(owned)).toMatchObject({ status: 'abandoned', diagnostics: { reason } });
	expect(await databaseExists(marker.databaseName, dependencies)).toBe(true);
	expect(await config()).toEqual(initial);
});

it('clears an interrupted deletion only after confirming absence', async () => {
	const { marker } = await staging.prepare(file);
	staging.release(marker);
	await setMarker({ ...marker, phase: 'discarding' });
	await createGardenDatabase(marker.databaseName, dependencies).delete();
	expect(await staging.discard(await staging.inspect())).toEqual({ status: 'missing' });
	expect(await config()).toEqual(initial);
});

it('does not delete when the durable fingerprint changes before failure cleanup', async () => {
	const adapter = createStagingAdapter(dependencies);
	const remove = vi.spyOn(dependencies.indexedDB, 'deleteDatabase');
	let changed;
	await expect(adapter.stage(undefined, datasetFingerprint(baseline), async () => {
		changed = { ...await staging.inspect(), fingerprint: 'sha256:' + '0'.repeat(64) };
		await setMarker(changed);
		throw new Error('write failed');
	})).rejects.toMatchObject({ code: 'STAGING_CLEANUP_FAILED', originalError: { message: 'write failed' } });
	expect(remove).not.toHaveBeenCalled();
	expect(await staging.inspect()).toEqual(changed);
	expect(await databaseExists(changed.databaseName, dependencies)).toBe(true);
});

it('late delete completion cannot clear a changed recovery marker or delete a replacement', async () => {
	const { marker } = await staging.prepare(file);
	const blocker = await new Promise(resolve => {
		const request = dependencies.indexedDB.open(marker.databaseName);
		request.onsuccess = () => resolve(request.result);
	});
	const changed = { ...marker, phase: 'discarding', fingerprint: 'sha256:' + '0'.repeat(64) };
	try {
		const result = await staging.discard(marker);
		expect(result.status).toBe('pending');
		await setMarker(changed);
	} finally {
		blocker.close();
	}
	expect(await databaseExists(marker.databaseName, dependencies)).toBe(false);
	const replacement = createGardenDatabase(marker.databaseName, dependencies);
	await replacement.open();
	replacement.close();
	await vi.waitFor(async () => {
		expect(await staging.discard(changed)).toMatchObject({ status: 'abandoned' });
	});
	expect(await databaseExists(marker.databaseName, dependencies)).toBe(true);
	expect(await config()).toEqual(initial);
});

it('bounds a recovery probe queued behind an external delete without issuing a second delete', async () => {
	const { marker } = await staging.prepare(file);
	staging.release(marker);
	const deleting = { ...marker, phase: 'discarding' };
	await setMarker(deleting);
	const factory = dependencies.indexedDB;
	const blocker = await new Promise(resolve => {
		const request = factory.open(marker.databaseName);
		request.onsuccess = () => resolve(request.result);
	});
	const remove = vi.spyOn(factory, 'deleteDatabase');
	try {
		await new Promise(resolve => { factory.deleteDatabase(marker.databaseName).onblocked = resolve; });
		expect(await staging.discard(deleting)).toEqual({ status: 'pending', marker: deleting });
		expect(await staging.inspect()).toEqual(deleting);
		expect(remove).toHaveBeenCalledTimes(1);
	} finally {
		blocker.close();
	}
	expect(await staging.discard(deleting)).toEqual({ status: 'missing' });
});

it('does not queue an implicit Dexie delete if the target vanishes between probe and recovery open', async () => {
	const { marker } = await staging.prepare(file);
	staging.release(marker);
	const factory = dependencies.indexedDB;
	const open = factory.open.bind(factory);
	const remove = vi.spyOn(factory, 'deleteDatabase');
	let opens = 0;
	vi.spyOn(factory, 'open').mockImplementation((name, ...args) => {
		if (name === marker.databaseName && ++opens === 2) factory.deleteDatabase(name);
		return open(name, ...args);
	});
	expect(await staging.discard(marker)).toEqual({ status: 'missing' });
	expect(remove).toHaveBeenCalledTimes(1);
	expect(await config()).toEqual(initial);
	expect(await databaseExists(marker.databaseName, dependencies)).toBe(false);
});

it('never creates or deletes a missing control database during recovery', async () => {
	const indexedDB = new IDBFactory();
	const remove = vi.spyOn(indexedDB, 'deleteDatabase');
	const recovery = createBackupStaging({ dependencies: { indexedDB, IDBKeyRange } });
	await expect(recovery.inspect()).rejects.toThrow(/Missing staging control/);
	expect(remove).not.toHaveBeenCalled();
	expect(await indexedDB.databases()).toEqual([]);
});
