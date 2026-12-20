import Dexie from 'dexie';
import * as sandbox from './backupSandbox.js';
import { IDBFactory, IDBKeyRange } from 'fake-indexeddb';
import { afterEach, beforeEach, expect, it, vi } from 'vitest';
import { openExisting } from './databaseLifecycle.js';
import { createControlDatabase } from './controlDatabase.js';
import { createGardenDatabaseName } from './databaseNames.js';
import { createGardenDatabase, discoverDatabaseNames } from './gardenDatabase.js';
import { initializeDexieStorage } from './initializeDexieStorage.js';
import { lockManager } from './testLockManager.js';

let dependencies, source, session, media;
const start = () => initializeDexieStorage({ dependencies });
const names = () => discoverDatabaseNames(dependencies);
const reset = async failure => {
	session = await failure.factoryReset({ authorized: true });
	return session;
};
async function change(action) {
	const db = createControlDatabase({ dependencies });
	try {
		return await action(db.table('configuration'));
	} finally {
		db.close();
	}
}
const removeMain = () => change(table => table.delete('main'));

beforeEach(async () => {
	dependencies = { indexedDB: new IDBFactory(), IDBKeyRange, locks: lockManager() };
	session = await start();
	source = session.databaseName;
	media = session.mediaDatabaseName;
	session.close();
});

afterEach(() => {
	session.close?.();
	vi.restoreAllMocks();
});

it.each(['missing control', 'missing row', 'invalid pointer', 'missing production', 'damaged records'])(
	'reuses fresh installation and returns a working session after %s', async fault => {
		if (fault === 'missing control') await createControlDatabase({ dependencies }).delete();
		if (fault === 'missing row') await removeMain();
		if (fault === 'invalid pointer') await change(table => table.update('main', { activeDatabase: 'foreign' }));
		const db = createGardenDatabase(source, dependencies);
		if (fault === 'missing production') await db.delete();
		if (fault === 'damaged records') await db.table('gardenTypes').add({ id: 'bad' });
		db.close();
		const failure = await start();
		expect(failure.status).toBe('recovery-required');
		await reset(failure);
		expect(session.status).toBe('ready');
		expect(session.databaseName).not.toBe(source);
		expect((await names()).sort()).toEqual(['solace-config', session.databaseName, media, session.mediaDatabaseName].filter(Boolean).sort());
		const control = await openExisting('solace-config', dependencies);
		const claims = await control.table('collectionRegistry').toArray();
		control.close();
		if (fault === 'missing control') {
			expect(session.mediaDatabaseName).toBeNull();
			expect(claims.some(row => row.mediaDatabase === media)).toBe(false);
		} else {
			expect(session.mediaDatabaseName).toMatch(/^solace-media-data-/);
			expect(claims).toContainEqual({ collectionId: expect.any(String), gardenDatabase: null, mediaDatabase: media });
		}
		const fresh = createGardenDatabase(session.databaseName, dependencies);
		expect(await fresh.table('locations').count()).toBe(1);
		expect(await fresh.table('gardenTypes').count()).toBeGreaterThan(0);
		expect(await fresh.table('notes').count()).toBe(0);
		fresh.close();
		const name = session.databaseName;
		session = await session.restart();
		expect(session.databaseName).toBe(name);
	});

it('requires explicit consent, Web Locks and no competing session', async () => {
	session = await start();
	await removeMain();
	const failure = await start();
	await expect(failure.factoryReset({ authorized: 1 })).rejects.toThrow(/authorization/);
	await expect(reset(failure)).rejects.toMatchObject({ code: 'EXCLUSIVE_ACCESS_REQUIRED' });
	session.close();
	dependencies.locks = undefined;
	await expect(reset(await start())).rejects.toMatchObject({ code: 'EXCLUSIVE_ACCESS_REQUIRED' });
	expect(await names()).toContain(source);
});

it('rejects stale consent after another instance has repaired the pointer', async () => {
	const main = await change(table => table.get('main'));
	await removeMain();
	const failure = await start();
	await change(table => table.add(main));
	await expect(reset(failure)).rejects.toMatchObject({ code: 'RECOVERY_CHANGED' });
	expect(await names()).toContain(source);
});

it.each([['QuotaExceededError', 'INSUFFICIENT_STORAGE'], ['SecurityError', 'STORAGE_ACCESS_FAILED']])(
	'preserves original storage and diagnostics on %s', async (name, code) => {
		await removeMain();
		const failure = await start();
		const open = dependencies.indexedDB.open.bind(dependencies.indexedDB);
		vi.spyOn(dependencies.indexedDB, 'open').mockImplementation((key, ...args) => {
			if (key.includes('sandbox')) throw new DOMException('private detail', name);
			return open(key, ...args);
		});
		await expect(reset(failure)).rejects.toMatchObject({
			code, diagnostics: { stage: 'storage-verification', exceptions: expect.arrayContaining([expect.objectContaining({ name })]) },
		});
		expect((await names()).sort()).toEqual(['solace-config', source, media]);
	});

it('preserves unrelated, malformed and schema-mismatched names including a damaged active store', async () => {
	await createGardenDatabase(source, dependencies).delete();
	const foreign = ['another-app', 'solace-garden-data-junk', source];
	for (const name of foreign) {
		const db = new Dexie(name, dependencies);
		db.version(3).stores({ private: 'id' });
		await db.table('private').add({ id: 'kept' });
		db.close();
	}
	await reset(await start());
	expect(session.status).toBe('ready');
	expect(session.preserved.sort()).toEqual(foreign.slice(1).sort());
	for (const name of foreign) {
		const db = await openExisting(name, dependencies);
		expect(await db.table('private').get('kept')).toEqual({ id: 'kept' });
		db.close();
	}
});

it('preserves an unconfirmed staging creation when the original is missing', async () => {
	const name = createGardenDatabaseName();
	const db = createGardenDatabase(name, dependencies);
	await db.open();
	db.close();
	await createGardenDatabase(source, dependencies).delete();
	await change(table => table.update('main', { recoveryState: {
		type: 'staging', phase: 'reserved', databaseName: name, sourceDatabase: source, operationId: name.slice(-36),
	} }));
	await reset(await start());
	expect(session.preserved).toEqual([name]);
	expect(await names()).toContain(name);
});

it('retries interrupted reset without deleting a possible replacement', async () => {
	await change(table => table.put({ id: 'main', resetDeleting: source, resetPreserved: [] }));
	await reset(await start());
	expect(session.preserved).toEqual([source]);
	expect(session.status).toBe('ready');
});

it('refuses a repaired dataset even with an unchanged control record', async () => {
	const db = createGardenDatabase(source, dependencies);
	await db.table('gardenTypes').add({ id: 'bad' });
	const failure = await start();
	await db.table('gardenTypes').delete('bad');
	db.close();
	await expect(reset(failure)).rejects.toMatchObject({ code: 'RECOVERY_CHANGED' });
	expect(await names()).toContain(source);
});

it('rejects a changed orphan inventory before creating control', async () => {
	await createControlDatabase({ dependencies }).delete();
	const failure = await start();
	const db = createGardenDatabase(createGardenDatabaseName(), dependencies);
	await db.open();
	db.close();
	await expect(reset(failure)).rejects.toMatchObject({ code: 'RECOVERY_CHANGED' });
	expect((await names()).sort()).toEqual([source, db.name, media].sort());
});

it('fails closed on a foreign control schema', async () => {
	await createControlDatabase({ dependencies }).delete();
	const other = new Dexie('solace-config', dependencies);
	other.version(3).stores({ foreign: 'id' });
	await other.table('foreign').put({ id: 'safe' });
	other.close();
	await expect(reset(await start())).rejects.toMatchObject({ code: 'STORAGE_ACCESS_FAILED' });
	expect(await names()).toContain(source);
	expect(await other.open().then(db => db.table('foreign').get('safe'))).toEqual({ id: 'safe' });
	other.close();
});

it('retries from a fresh startup after a deletion failure without adopting old data', async () => {
	await removeMain();
	const failure = await start();
	const original = dependencies.indexedDB.deleteDatabase.bind(dependencies.indexedDB);
	const deletion = vi.spyOn(dependencies.indexedDB, 'deleteDatabase').mockImplementation(name => {
		if (name === source) throw new DOMException('Denied', 'SecurityError');
		return original(name);
	});
	await expect(reset(failure)).rejects.toMatchObject({ code: 'STORAGE_ACCESS_FAILED' });
	deletion.mockRestore();
	const interrupted = await start();
	expect(interrupted.error.code).toBe('CONFIGURATION_INVALID');
	await reset(interrupted);
	expect(session.status).toBe('ready');
	expect(session.databaseName).not.toBe(source);
	expect(session.preserved).toEqual([source]);
});

it.each(['activating', 'cleanup-pending'])('resets after unrecoverable %s', async type => {
	const name = createGardenDatabaseName();
	const db = createGardenDatabase(name, dependencies);
	await db.table('gardenTypes').add({ id: 'bad' });
	db.close();
	const fingerprint = 'sha256:' + '0'.repeat(64);
	await change(table => table.update('main', {
		activeDatabase: name, previousDatabase: source,
		recoveryState: {
			type, phase: 'verified', databaseName: name, sourceDatabase: source, operationId: name.slice(-36),
			fingerprint, sourceFingerprint: fingerprint, showWelcomeAtStartup: true,
		},
	}));
	const failure = await start();
	expect(failure.error.code).toBe('RESTORE_RECOVERY_FAILED');
	await reset(failure);
	expect(session.status).toBe('ready');
	expect((await names()).sort()).toEqual(['solace-config', session.databaseName, media, session.mediaDatabaseName].filter(Boolean).sort());
});

it('aborts before reset and removes the disposable database on readback mismatch', async () => {
	await removeMain();
	const failure = await start();
	const create = sandbox.createEmptySandbox;
	vi.spyOn(sandbox, 'createEmptySandbox').mockImplementation(async options => {
		const probe = await create(options);
		return { ...probe, read: async () => ({ notes: [{ id: 'different' }] }) };
	});
	await expect(reset(failure)).rejects.toMatchObject({
		code: 'STORAGE_ACCESS_FAILED', diagnostics: { stage: 'storage-verification' },
	});
	expect((await names()).sort()).toEqual(['solace-config', source, media]);
	expect(await change(table => table.get('main'))).toBeUndefined();
});

function failCandidate(error) {
	const open = dependencies.indexedDB.open.bind(dependencies.indexedDB);
	vi.spyOn(dependencies.indexedDB, 'open').mockImplementation((name, ...args) => {
		if (name === source) throw error;
		return open(name, ...args);
	});
	return vi.spyOn(dependencies.indexedDB, 'deleteDatabase');
}

it('preserves an unreadable active database, reports redacted diagnostics and retires verified peers', async () => {
	const peer = createGardenDatabase(createGardenDatabaseName(), dependencies);
	await peer.open();
	peer.close();
	const deletion = failCandidate(new DOMException('private contents', 'UnknownError'));
	const failure = await start();
	expect(failure.error.code).toBe('GARDEN_OPEN_FAILED');
	await reset(failure);
	expect(session.status).toBe('ready');
	expect(session.preserved).toEqual([source]);
	expect(session.unreadable).toMatchObject([{
		databaseName: source,
		diagnostics: {
			code: 'DATABASE_UNREADABLE', stage: 'candidate-open',
			exceptions: expect.arrayContaining([expect.objectContaining({ name: 'UnknownError' })]),
		},
	}]);
	expect(JSON.stringify(session.unreadable)).not.toContain('private contents');
	expect(deletion).not.toHaveBeenCalledWith(source);
	expect(deletion).toHaveBeenCalledWith(peer.name);
	expect((await names()).sort()).toEqual(['solace-config', source, session.databaseName, media, session.mediaDatabaseName].sort());
	session = await session.restart();
	expect(session.status).toBe('ready');
});

it.each(['QuotaExceededError', 'SecurityError', 'AbortError', 'InvalidStateError'])(
	'stops on candidate open %s even when the sandbox works', async name => {
		await removeMain();
		const failure = await start();
		const deletion = failCandidate(new DOMException('failed', name));
		await expect(reset(failure)).rejects.toMatchObject({
			code: name === 'QuotaExceededError' ? 'INSUFFICIENT_STORAGE' : 'STORAGE_ACCESS_FAILED',
		});
		expect(deletion).not.toHaveBeenCalledWith(source);
		expect((await start()).error.code).toBe('CONFIGURATION_INVALID');
	});

it('stops if independent storage verification fails after a candidate error', async () => {
	await removeMain();
	const failure = await start();
	const create = sandbox.createEmptySandbox;
	const probe = vi.spyOn(sandbox, 'createEmptySandbox').mockImplementationOnce(create)
		.mockRejectedValue(new DOMException('offline', 'UnknownError'));
	const deletion = failCandidate(new DOMException('unavailable', 'UnknownError'));
	await expect(reset(failure)).rejects.toMatchObject({ code: 'STORAGE_ACCESS_FAILED' });
	expect(probe).toHaveBeenCalledTimes(2);
	expect(deletion).not.toHaveBeenCalledWith(source);
	expect((await start()).error.code).toBe('CONFIGURATION_INVALID');
});

it('refuses to overwrite changed control state during candidate isolation', async () => {
	await removeMain();
	const failure = await start();
	const create = sandbox.createEmptySandbox;
	vi.spyOn(sandbox, 'createEmptySandbox').mockImplementationOnce(create).mockImplementationOnce(async options => {
		await change(table => table.put({ id: 'main', replacement: true }));
		return create(options);
	});
	const deletion = failCandidate(new DOMException('unreadable', 'UnknownError'));
	await expect(reset(failure)).rejects.toMatchObject({ code: 'RECOVERY_CHANGED' });
	expect(deletion).not.toHaveBeenCalledWith(source);
	expect(await change(table => table.get('main'))).toEqual({ id: 'main', replacement: true });
});

it('stops the outstanding callback when exclusive access is lost during the second probe', async () => {
	await removeMain();
	const failure = await start();
	let revoke, finish, callback;
	const revoked = new Promise((_, reject) => { revoke = reject; });
	const request = dependencies.locks.request.bind(dependencies.locks);
	vi.spyOn(dependencies.locks, 'request').mockImplementation((name, options, action) => {
		if (name !== 'solace-garden-sessions' || !options.ifAvailable) return request(name, options, action);
		return request(name, options, lock => {
			callback = action(lock);
			return Promise.race([callback, revoked]);
		});
	});
	const create = sandbox.createEmptySandbox;
	vi.spyOn(sandbox, 'createEmptySandbox').mockImplementationOnce(create).mockImplementationOnce(async options => {
		await new Promise(resolve => {
			finish = resolve;
			revoke(new DOMException('lock lost', 'AbortError'));
		});
		return create(options);
	});
	const deletion = failCandidate(new DOMException('unreadable', 'UnknownError'));
	await expect(reset(failure)).rejects.toThrow();
	finish();
	await expect(callback).rejects.toThrow(/access lost/);
	expect(deletion).not.toHaveBeenCalledWith(source);
	expect((await start()).error.code).toBe('CONFIGURATION_INVALID');
});
