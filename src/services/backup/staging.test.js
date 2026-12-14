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
	expect(await names()).toEqual(['solace-config', active.databaseName]);
});

it('requires explicit continuation and validates the newly supplied bytes before estimating again', async () => {
	const service = createBackupStaging({ dependencies, estimate, multiplier: 3 });
	expect(await service.prepare(file)).toMatchObject({ status: 'confirmation-required',
		storage: { status: 'insufficient', requiredBytes: payloadBytes * 3 } });
	expect(await config()).toEqual(initial);
	expect(await names()).toHaveLength(2);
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
		stage: (signal, verify) => adapter.stage(signal, db => verify({
			...db,
			async write(dataset, signal) {
				expect((await config()).recoveryState.phase).toBe('owned');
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
	expect(await names()).toHaveLength(2);
});

it('rejects uncertain ownership, recovers interrupted writes and clears missing targets without sweeping', async () => {
	const { marker } = await staging.prepare(file);
	const unrelated = createGardenDatabase('solace-garden-sandbox-unrelated', dependencies);
	await unrelated.open();
	unrelated.close();
	await setMarker({ ...marker, phase: 'reserved' });
	await expect(staging.discard(await staging.inspect())).rejects.toMatchObject({ code: 'STAGING_CLEANUP_FAILED' });
	expect(await databaseExists(marker.databaseName, dependencies)).toBe(true);
	await setMarker({ ...marker, phase: 'owned' });
	await expect(staging.discard(marker)).rejects.toThrow(/ownership/);
	await staging.discard(await staging.inspect());
	await setMarker({ ...marker, phase: 'reserved' });
	await staging.discard(await staging.inspect());
	expect(await config()).toEqual(initial);
	expect(await databaseExists(unrelated.name, dependencies)).toBe(true);
});

it('retains the marker after blocked deletion and permits a safe retry', async () => {
	const { marker } = await staging.prepare(file);
	const blocker = await new Promise(resolve => {
		const request = dependencies.indexedDB.open(marker.databaseName);
		request.onsuccess = () => resolve(request.result);
	});
	try {
		await expect(staging.discard(marker)).rejects.toMatchObject({ code: 'STAGING_CLEANUP_FAILED' });
		expect(await staging.inspect()).toEqual(marker);
	} finally {
		blocker.close();
	}
	await staging.discard(marker);
	expect(await config()).toEqual(initial);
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
	expect(await names()).toHaveLength(2);
});
