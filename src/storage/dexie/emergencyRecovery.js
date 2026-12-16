import { quotaExceeded } from '../../utils/quotaExceeded.js';
import { createUUID } from '../../utils/uuid.js';
import { applicationAccess, withStagingLock } from './applicationAccess.js';
import { createEmptySandbox } from './backupSandbox.js';
import { CONTROL_DATABASE_NAME, CONTROL_STORE_NAME, GARDEN_STORES, MAIN_CONFIG_ID } from './constants.js';
import { createControlDatabase, createInitialConfig, validateControlSchema } from './controlDatabase.js';
import { openExisting, removeOpenDatabase } from './databaseLifecycle.js';
import { isGardenDatabaseName } from './databaseNames.js';
import { discoverDatabaseNames, findGardenDatabaseNames, validateGardenSchema } from './gardenDatabase.js';
import { startupDiagnostics } from './startupDiagnostics.js';

async function verifyStorage(dependencies) {
	const sandbox = await createEmptySandbox({ dependencies });
	let failure;
	try {
		const token = createUUID();
		const dataset = Object.fromEntries(Object.keys(GARDEN_STORES).map(name => [name, []]));
		dataset.notes.push({ id: token });
		await sandbox.write(dataset);
		const { notes } = await sandbox.read();
		if (notes.length !== 1 || notes[0].id !== token) throw new Error('Storage verification failed.');
	} catch (error) {
		failure = error;
	}
	try {
		await sandbox.remove();
	} catch (error) {
		if (!failure) throw error;
		throw Object.assign(new Error('Storage verification and cleanup failed.', { cause: failure }), {
			cleanupError: error,
		});
	}
	if (failure) throw failure;
}

function changed() {
	return Object.assign(new Error('Retry Garden startup before resetting.'), { code: 'RECOVERY_CHANGED' });
}

function sameRecord(left, right) {
	return JSON.stringify(left) === JSON.stringify(right);
}

function checkControlSchema(control) {
	if (!validateControlSchema(control)) throw new Error('Unrecognized control database.');
	const store = control.backendDB().transaction(CONTROL_STORE_NAME).objectStore(CONTROL_STORE_NAME);
	if (store.keyPath !== 'id' || store.autoIncrement || store.indexNames.length) throw changed();
}

async function checkControl(dependencies, expected) {
	const control = await openExisting(CONTROL_DATABASE_NAME, dependencies);
	try {
		if (Boolean(control) !== expected.hasControlDatabase) throw changed();
		if (!control) {
			const names = findGardenDatabaseNames(await discoverDatabaseNames(dependencies)).sort();
			if (!sameRecord(names, expected.orphanNames)) throw changed();
			return;
		}
		checkControlSchema(control);
		const row = await control.table(CONTROL_STORE_NAME).get(MAIN_CONFIG_ID);
		if (!sameRecord(row, expected.configuration)) throw changed();
	} finally {
		control?.close();
	}
}

async function replaceStorage({ dependencies, randomUUID }, expected) {
	const names = await discoverDatabaseNames(dependencies);
	if (expected.orphanNames && !sameRecord(findGardenDatabaseNames(names).sort(), expected.orphanNames)) throw changed();
	if (expected.code === 'GARDEN_DATABASE_MISSING' && names.includes(expected.configuration.activeDatabase)) throw changed();
	const fresh = createInitialConfig(randomUUID);
	if (!isGardenDatabaseName(fresh.activeDatabase) || names.includes(fresh.activeDatabase)) throw changed();
	let current = expected.configuration;
	const state = current?.recoveryState;
	const excluded = new Set(Array.isArray(current?.resetPreserved) ? current.resetPreserved : []);
	if (state?.type === 'staging' && ['reserved', 'discarding'].includes(state.phase)) excluded.add(state.databaseName);
	if (state?.deleting) excluded.add(current.previousDatabase);
	if (current?.resetDeleting) excluded.add(current.resetDeleting);
	const marker = { id: MAIN_CONFIG_ID, resetPreserved: [...excluded] };
	let control = await openExisting(CONTROL_DATABASE_NAME, dependencies);
	const preserved = [];
	try {
		if (Boolean(control) !== expected.hasControlDatabase) throw changed();
		if (!control) {
			let created = false;
			control = createControlDatabase({ dependencies, initialRecord: marker });
			control.on('populate', () => { created = true; });
			await control.open();
			if (!created) throw changed();
			current = marker;
		}
		checkControlSchema(control);
		const table = control.table(CONTROL_STORE_NAME);

		// A reset marker is deliberately invalid for ordinary startup. A crash
		// cannot cause startup to adopt a partially retired restore pair.
		async function replaceMain(next) {
			if (!control.isOpen()) throw changed();
			await control.transaction('rw', table, async () => {
				const row = await table.get(MAIN_CONFIG_ID);
				if (!sameRecord(row, current) ||
					await table.count() !== (row === undefined ? 0 : 1)) throw changed();
				await table.put(next);
			});
			current = next;
		}

		await replaceMain(marker);

		for (const name of findGardenDatabaseNames(names)) {
			if (!isGardenDatabaseName(name) || excluded.has(name)) {
				preserved.push(name);
				continue;
			}
			const db = await openExisting(name, dependencies);
			if (!db) continue;
			try {
				if (!validateGardenSchema(db) || db.tables.some(table => table.schema.primKey.auto)) {
					preserved.push(name);
					continue;
				}
				// Persist every attempted name so a crash during a later deletion
				// cannot authorize deleting a replacement at an earlier name.
				await replaceMain({ ...marker, resetPreserved: [...excluded], resetDeleting: name });
				excluded.add(name);
				await removeOpenDatabase(db);
			} finally {
				db.close();
			}
		}
		await replaceMain(fresh);
		return preserved;
	} finally {
		control?.close();
	}
}

export function createEmergencyRecovery(options, expected, locks, initialize) {
	return {
		async factoryReset({ authorized } = {}) {
			if (authorized !== true) throw new Error('Explicit factory reset authorization required.');
			const access = applicationAccess(locks);
			let session;
			try {
				session = await emergencyReset(options, expected, access, locks, initialize);
				return session;
			} finally {
				if (session?.status !== 'ready') access.close();
			}
		},
	};
}

async function emergencyReset(options, expected, access, locks, initialize) {
	let stage = 'application-access';
	try {
		if (!locks) throw new Error('Exclusive access required.');
		return await access.start(async () => {
			const preserved = await access.recover(async () => {
				stage = 'storage-verification';
				await verifyStorage(options.dependencies);
				stage = 'startup-recheck';
				await checkControl(options.dependencies, expected);
				// Already exclusive. Ordinary startup may now recover without loss.
				const retry = await initialize({ recover: action => action(), close() {} });
				retry.close?.();
				if (retry.error?.code !== expected.code) throw changed();
				if (retry.error.storageCode === 'INSUFFICIENT_STORAGE') {
					throw new DOMException('Insufficient storage.', 'QuotaExceededError');
				}
				stage = 'factory-reset';
				return withStagingLock(locks, () => replaceStorage(options, expected));
			});
			stage = 'first-run';
			const session = await initialize(access);
			return { ...session, preserved };
		});
	} catch (cause) {
		const code = quotaExceeded(cause) ? 'INSUFFICIENT_STORAGE' :
			cause.code === 'RECOVERY_CHANGED' ? cause.code :
				stage === 'application-access' ? 'EXCLUSIVE_ACCESS_REQUIRED' : 'STORAGE_ACCESS_FAILED';
		throw Object.assign(new Error('Garden reset could not finish.', { cause }), {
			code, diagnostics: startupDiagnostics(code, stage, cause),
		});
	}
}
