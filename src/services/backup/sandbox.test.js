import { IDBFactory, IDBKeyRange } from 'fake-indexeddb';
import { afterEach, beforeAll, beforeEach, expect, it, vi } from 'vitest';
import fixture from '../../../tests/fixtures/sample-data.json';
import { createEmptySandbox } from '../../storage/dexie/backupSandbox.js';
import { createGardenDatabase, findGardenDatabaseNames, validateGardenSchema } from '../../storage/dexie/gardenDatabase.js';
import { createControlDatabase } from '../../storage/dexie/controlDatabase.js';
import { initializeDexieStorage } from '../../storage/dexie/initializeDexieStorage.js';
import { compareDatasets, recordStores } from './compare.js';
import { createSandboxSession } from './sandbox.js';
import { exportBackup } from './export.js';

const stores = fixture.origins[0].indexedDB.find(db => db.stores.some(store => store.name === 'gardens')).stores;
const canonical = Object.fromEntries(stores.map(({ name, records }) => [name, records.map(record => record.value)]));
const minimal = { ...Object.fromEntries(recordStores.map(store => [store, []])),
	collection: canonical.collection, gardenTypes: canonical.gardenTypes, locations: canonical.locations.filter(location => location.isSystemDefault) };
let dependencies, session, archive, small;
const names = async () => (await dependencies.indexedDB.databases()).map(db => db.name);
const create = options => createEmptySandbox({ dependencies, ...options });

beforeAll(async () => {
	const storage = { getItem: () => 'false' };
	archive = await exportBackup({ snapshot: { dataset: canonical }, storage });
	small = await exportBackup({ snapshot: { dataset: minimal }, storage });
});
beforeEach(() => {
	dependencies = { indexedDB: new IDBFactory(), IDBKeyRange };
	session = createSandboxSession(create);
});
afterEach(async () => {
	vi.restoreAllMocks();
	await session.dispose();
});

it.each([['canonical', 241], ['minimal', 10]])('round trips the %s export into the real empty schema', async (kind, count) => {
	const dataset = kind === 'canonical' ? canonical : minimal;
	const result = await session.restore(kind === 'canonical' ? archive.blob : small.blob, { snapshot: { dataset } });
	const { handle, comparison, warnings } = result;
	expect(warnings.map(issue => issue.code)).toEqual(kind === 'canonical' ? ['STALE_TEMPLATE_LOCATION'] : []);
	expect(await names()).toEqual([handle.databaseName]);
	expect(findGardenDatabaseNames(await names())).toEqual([]);
	expect(result.sourceComparison.equal).toBe(true);
	expect(comparison.equal).toBe(true);
	expect(Object.values(comparison.counts).reduce((a, b) => a + b)).toBe(count);
	const db = createGardenDatabase(handle.databaseName, dependencies);
	try {
		await db.open();
		expect(validateGardenSchema(db)).toBe(true);
		expect(handle.schemaVersion).toBe(db.verno);
		for (const store of recordStores) {
			const rows = await db.table(store).toArray();
			expect(rows).toHaveLength(dataset[store].length);
			expect(rows).toEqual(expect.arrayContaining(dataset[store]));
		}
		await db.table('locations').update(minimal.locations[0].id, { name: 'changed' });
		expect(await session.compare(handle)).toMatchObject({ equal: false,
			differences: [{ store: 'locations', kind: 'changed', field: 'name' }] });
	} finally { db.close(); }
	await session.remove(handle);
	expect(await names()).toEqual([]);
});

it('reports missing, extra and nested field differences without comparing store order or property order', () => {
	const actual = structuredClone(canonical);
	actual.notes.reverse();
	const template = actual.gardenTemplates[0];
	template.configuration = Object.fromEntries(Object.entries(template.configuration).reverse());
	expect(compareDatasets(canonical, actual).equal).toBe(true);
	const missing = actual.notes.pop();
	actual.notes.push({ ...missing, id: 'extra' });
	actual.listItems[0].sortOrder++;
	template.configuration.typeIds.push('extra');
	const differences = compareDatasets(canonical, actual).differences;
	expect(differences).toEqual(expect.arrayContaining([
		expect.objectContaining({ kind: 'missing', recordId: missing.id }),
		expect.objectContaining({ kind: 'extra', recordId: 'extra' }),
		expect.objectContaining({ kind: 'changed', field: 'sortOrder' }),
		expect.objectContaining({ kind: 'changed', field: expect.stringMatching(/^configuration.typeIds\[/) }),
	]));
	expect(compareDatasets({ ...minimal, gardens: [{ id: 'g', values: [1, 2] }] },
		{ ...minimal, gardens: [{ id: 'g', values: [2, 1] }] }).differenceCount).toBe(2);
});

it('rejects an invalid input before database creation regardless of previous reports', async () => {
	const factory = vi.fn(create);
	const other = createSandboxSession(factory);
	await expect(other.restore(new Blob(['bad']), { report: { valid: true, dataset: canonical } }))
		.rejects.toMatchObject({ code: 'INVALID_SANDBOX_BACKUP', report: { valid: false } });
	expect(factory).not.toHaveBeenCalled();
});

it('restricts inspection, comparison and deletion to exact live session handles', async () => {
	const { handle } = await session.restore(archive.blob);
	const other = createSandboxSession(create);
	await expect(other.remove(handle)).rejects.toMatchObject({ code: 'SANDBOX_NOT_OWNED' });
	for (const forged of [handle.databaseName, { ...handle }, 'solace-config', 'solace-garden-data-forged', undefined]) {
		for (const action of [session.inspect, session.compare, session.remove]) {
			await expect(action(forged)).rejects.toMatchObject({ code: 'SANDBOX_NOT_OWNED' });
		}
	}
	const page = await session.inspect(handle, 'notes', 1);
	expect(page).toMatchObject({ total: 29, offset: 1, record: { id: expect.any(String) } });
	page.record.text = 'changed preview';
	expect((await session.compare(handle)).equal).toBe(true);
	await expect(session.inspect(handle, 'configuration')).rejects.toThrow();
	await expect(session.inspect(handle, 'notes', -1)).rejects.toThrow();
	await session.dispose();
	await expect(session.remove(handle)).rejects.toMatchObject({ code: 'SANDBOX_NOT_OWNED' });
	await expect(session.restore(archive.blob)).rejects.toMatchObject({ code: 'SANDBOX_SESSION_CLOSED' });
	expect(await names()).toEqual([]);
});

it('never opens source or control handles or applies portable preferences during restoration', async () => {
	const active = await initializeDexieStorage({ dependencies });
	const control = createControlDatabase({ dependencies });
	await control.open();
	const before = await active.backupSnapshotSource.capture();
	const pointers = await control.table('configuration').toArray();
	const setItem = vi.fn();
	vi.stubGlobal('localStorage', { setItem });
	try {
		const open = vi.spyOn(dependencies.indexedDB, 'open');
		const remove = vi.spyOn(dependencies.indexedDB, 'deleteDatabase');
		const { handle } = await session.restore(archive.blob);
		await session.remove(handle);
		expect(open.mock.calls.every(([name]) => name === handle.databaseName)).toBe(true);
		expect(remove.mock.calls).toEqual([[handle.databaseName]]);
		expect(await active.backupSnapshotSource.capture()).toEqual(before);
		expect(await control.table('configuration').toArray()).toEqual(pointers);
		expect(setItem).not.toHaveBeenCalled();
	} finally {
		vi.unstubAllGlobals();
		control.close();
		active.close();
	}
});

it('rolls back the entire write transaction on a late duplicate key', async () => {
	const db = await create();
	try {
		await expect(db.write({ ...canonical, drafts: [...canonical.drafts, canonical.drafts[0]] })).rejects.toThrow();
		const after = await db.read();
		for (const rows of Object.values(after)) expect(rows).toEqual([]);
	} finally { await db.remove(); }
});

it.each(['write', 'read', 'mismatch', 'cancel'])('discards a failed %s attempt while keeping earlier results', async stage => {
	const controller = new AbortController();
	let attempt = 0;
	session = createSandboxSession(async options => {
		const db = await create(options);
		if (!attempt++) return db;
		if (stage === 'write') db.write = async () => { throw new DOMException('full', 'QuotaExceededError'); };
		if (stage === 'read') db.read = async () => { throw new Error('read failed'); };
		if (stage === 'mismatch') db.read = async () => ({ ...minimal, locations: [] });
		if (stage === 'cancel') {
			const write = db.write;
			db.write = async (...args) => { await write(...args); controller.abort(); };
		}
		return db;
	});
	const { handle } = await session.restore(small.blob);
	await expect(session.restore(archive.blob, { signal: controller.signal })).rejects.toMatchObject({
		write: { code: 'SANDBOX_QUOTA' }, read: { code: 'SANDBOX_RESTORE_FAILED', stage: 'readback' },
		mismatch: { code: 'SANDBOX_MISMATCH', comparison: { equal: false } }, cancel: { name: 'AbortError' },
	}[stage]);
	expect(await names()).toEqual([handle.databaseName]);
	expect((await session.compare(handle)).equal).toBe(true);
});

it('reports cleanup failure even when the original attempt was cancelled', async () => {
	const controller = new AbortController();
	const cleanup = vi.fn(async () => { throw new Error('blocked'); });
	const other = createSandboxSession(async () => ({
		name: 'owned', write: async () => controller.abort(), remove: cleanup,
	}));
	await expect(other.restore(small.blob, { signal: controller.signal })).rejects.toMatchObject({
		code: 'SANDBOX_CLEANUP_FAILED', databaseName: 'owned', stage: 'write',
	});
	expect(cleanup).toHaveBeenCalledOnce();
});

it('never adopts or deletes a pre-existing sandbox, even if the generated name collides', async () => {
	vi.spyOn(globalThis.crypto, 'getRandomValues').mockImplementation(array => array.fill(0));
	const { handle } = await session.restore(small.blob);
	const other = createSandboxSession(create);
	await expect(other.restore(archive.blob)).rejects.toMatchObject({ code: 'SANDBOX_RESTORE_FAILED', stage: 'create' });
	await other.dispose();
	expect(await names()).toEqual([handle.databaseName]);
	expect((await session.compare(handle)).equal).toBe(true);
});

it('will not delete a replacement after losing its original open connection', async () => {
	const { handle } = await session.restore(small.blob);
	vi.spyOn(console, 'warn').mockImplementation(() => {});
	await new Promise((resolve, reject) => {
		const request = dependencies.indexedDB.deleteDatabase(handle.databaseName);
		request.onsuccess = resolve;
		request.onerror = reject;
	});
	const replacement = createGardenDatabase(handle.databaseName, dependencies);
	await replacement.open();
	try {
		await expect(session.remove(handle)).rejects.toMatchObject({ code: 'SANDBOX_CLEANUP_FAILED' });
		expect(await names()).toEqual([handle.databaseName]);
		expect(replacement.isOpen()).toBe(true);
	} finally { replacement.close(); }
});

it('cancels during a real transaction and deletes the partial attempt', async () => {
	const controller = new AbortController();
	const reason = new Error('stop writing');
	session = createSandboxSession(async options => {
		const db = await create(options);
		const write = db.write;
		db.write = (dataset, signal) => {
			const wrapped = new Proxy(dataset, {
				get(target, store) {
					if (store === 'notes') controller.abort(reason);
					return target[store];
				},
			});
			return write(wrapped, signal);
		};
		return db;
	});
	await expect(session.restore(archive.blob, { signal: controller.signal })).rejects.toBe(reason);
	expect(await names()).toEqual([]);
});

it('disposes every owned database and refuses late publication after session teardown', async () => {
	await session.restore(small.blob);
	await session.restore(archive.blob);
	expect(await names()).toHaveLength(2);
	const pending = session.restore(small.blob);
	await Promise.all([session.dispose(), expect(pending).rejects.toMatchObject({ code: 'SANDBOX_SESSION_CLOSED' })]);
	expect(await names()).toEqual([]);
});

it('reports a blocked native delete and retires the handle instead of waiting indefinitely', async () => {
	const { handle } = await session.restore(small.blob);
	const blocker = await new Promise((resolve, reject) => {
		const request = dependencies.indexedDB.open(handle.databaseName);
		request.onsuccess = () => resolve(request.result);
		request.onerror = reject;
	});
	vi.spyOn(console, 'warn').mockImplementation(() => {});
	try {
		await expect(session.remove(handle)).rejects.toMatchObject({
			code: 'SANDBOX_CLEANUP_FAILED', databaseName: handle.databaseName,
		});
		await expect(session.remove(handle)).rejects.toMatchObject({ code: 'SANDBOX_NOT_OWNED' });
	} finally { blocker.close(); }
});

it('cancels before creation without accepting any records', async () => {
	const factory = vi.fn(create);
	const other = createSandboxSession(factory);
	const reason = new Error('stop before validation');
	await expect(other.restore(small.blob, { signal: AbortSignal.abort(reason) })).rejects.toBe(reason);
	expect(factory).not.toHaveBeenCalled();
});
