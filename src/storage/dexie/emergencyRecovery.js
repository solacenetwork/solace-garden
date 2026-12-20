import { requireSameCollection } from './mediaDatabase.js';
import { resetAndRestore as restoreEmergencyBackup } from '../../services/backup/emergencyRestore.js';
import { createStagingAdapter } from './backupStaging.js';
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

// Only candidate opens can be isolated. Permission, cancellation, quota
// and unknown wrapper causes must still stop the entire operation.
const candidateErrors = new Set(['UnknownError', 'VersionError', 'DataError', 'SchemaError', 'OpenFailedError']);

function potentiallyUnreadable(error, seen = new Set()) {
	if (!candidateErrors.has(error?.name) || seen.has(error)) return false;
	seen.add(error);
	return (!error.cause || potentiallyUnreadable(error.cause, seen)) &&
		(!error.inner || potentiallyUnreadable(error.inner, seen));
}

async function replaceStorage({ dependencies, randomUUID }, expected, requireAccess, beginReset, collection) {
	const names = await discoverDatabaseNames(dependencies);
	if (expected.orphanNames && !sameRecord(findGardenDatabaseNames(names).sort(), expected.orphanNames)) throw changed();
	if (expected.code === 'GARDEN_DATABASE_MISSING' && names.includes(expected.configuration.activeDatabase)) throw changed();
	const fresh = createInitialConfig(randomUUID);
	if (collection) {
		fresh.recoveryState.collection = collection;
		if (expected.configuration?.activeMediaDatabase) fresh.recoveryState.skipMedia = true;
	}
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
	const unreadable = [];
	try {
		if (Boolean(control) !== expected.hasControlDatabase) throw changed();
		requireAccess();
		if (collection) {
			// With a damaged or absent control record, a surviving Garden may
			// be the only remaining evidence of the outgoing collection.
			for (const name of findGardenDatabaseNames(names)) {
				if (!isGardenDatabaseName(name) || excluded.has(name)) continue;
				let candidate;
				try {
					candidate = await openExisting(name, dependencies);
					if (!candidate || !validateGardenSchema(candidate)) continue;
					const record = await candidate.table('collection').get('main');
					if (record?.collectionId) {
						requireSameCollection(record.collectionId, collection.collectionId);
						fresh.recoveryState.skipMedia = true;
					}
				} catch (error) {
					if (!potentiallyUnreadable(error)) throw error;
				} finally {
					candidate?.close();
				}
			}
			requireAccess();
		}
		if (!control) {
			beginReset();
			let created = false;
			control = createControlDatabase({ dependencies, initialRecord: marker });
			control.on('populate', () => { created = true; });
			await control.open();
			if (!created) throw changed();
			current = marker;
		}
		checkControlSchema(control);
		const table = control.table(CONTROL_STORE_NAME);
		const registry = control.table('collectionRegistry');

		// A reset marker is deliberately invalid for ordinary startup. A crash
		// cannot cause startup to adopt a partially retired restore pair.
		async function replaceMain(next) {
			requireAccess();
			if (!control.isOpen()) throw changed();
			await control.transaction('rw', table, registry, async () => {
				const row = await table.get(MAIN_CONFIG_ID);
				if (!sameRecord(row, current) ||
					await table.count() !== (row === undefined ? 0 : 1)) throw changed();
				for (const entry of await registry.toArray()) {
					if (collection && entry.gardenDatabase !== null) requireSameCollection(entry.collectionId, collection.collectionId);
					if (isGardenDatabaseName(entry.gardenDatabase) && !names.includes(entry.gardenDatabase)) {
						await registry.update(entry.collectionId, { gardenDatabase: null });
					}
				}
				requireAccess();
				beginReset();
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
			requireAccess();
			let db;
			try {
				db = await openExisting(name, dependencies);
			} catch (cause) {
				if (quotaExceeded(cause) || !potentiallyUnreadable(cause)) throw cause;
				// An UnknownError can also indicate an origin-wide failure.
				// Confirm independent writes, discovery and durable ownership.
				requireAccess();
				await verifyStorage(dependencies);
				requireAccess();
				const inventory = await discoverDatabaseNames(dependencies);
				if (!inventory.includes(name) || inventory.includes(fresh.activeDatabase)) throw changed();
				await checkControl(dependencies, { hasControlDatabase: true, configuration: current });
				excluded.add(name);
				await replaceMain({ ...marker, resetPreserved: [...excluded] });
				preserved.push(name);
				unreadable.push({
					databaseName: name,
					diagnostics: startupDiagnostics('DATABASE_UNREADABLE', 'candidate-open', cause),
				});
				continue;
			}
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
				requireAccess();
				await removeOpenDatabase(db);
				names.splice(names.indexOf(name), 1);
			} finally {
				db.close();
			}
		}
		await replaceMain(fresh);
		return { preserved, unreadable, freshName: fresh.activeDatabase };
	} finally {
		control?.close();
	}
}

export function createEmergencyRecovery(options, expected, locks, initialize) {
	async function run(workflow) {
		const access = applicationAccess(locks);
		let session;
		try {
			session = await emergencyReset(options, expected, access, locks, initialize, workflow);
			return session;
		} finally {
			if (session?.status !== 'ready') access.close();
		}
	}

	return {
		async factoryReset({ authorized } = {}) {
			if (authorized !== true) throw new Error('Explicit factory reset authorization required.');
			return run();
		},
		resetAndRestore(file, settings) {
			return restoreEmergencyBackup(file, settings, run);
		},
	};
}

async function emergencyReset(options, expected, access, locks, initialize, workflow) {
	let started = false;
	function beginReset() {
		if (started) return;
		workflow?.signal?.throwIfAborted();
		started = true;
		workflow?.beginReset();
	}
	let stage = 'application-access';
	try {
		if (!locks) throw new Error('Exclusive access required.');
		return await access.start(async () => {
			const report = await access.recover(async requireAccess => {
				workflow?.signal?.throwIfAborted();
				stage = 'storage-verification';
				await verifyStorage(options.dependencies);
				requireAccess();
				stage = 'startup-recheck';
				await checkControl(options.dependencies, expected);
				requireAccess();
				workflow?.signal?.throwIfAborted();
				// Already exclusive. Ordinary startup may now recover without loss.
				const retry = await initialize({ recover: action => action(), close() {} });
				retry.close?.();
				if (retry.error?.code !== expected.code) throw changed();
				if (retry.error.storageCode === 'INSUFFICIENT_STORAGE') {
					throw new DOMException('Insufficient storage.', 'QuotaExceededError');
				}
				stage = 'factory-reset';
				requireAccess();
				return withStagingLock(locks, async () => {
					const { freshName, ...report } = await replaceStorage(options, expected, requireAccess, beginReset, workflow?.collection);
					if (!workflow) return report;
					requireAccess();
					stage = 'first-run';
					// Both locks belong to the enclosing recovery. Closing this
					// temporary session must only close its database connection.
					const fresh = await initialize({
						freshName, requireAccess, close() {},
						activate(action) {
							requireAccess();
							return action(requireAccess);
						},
					});
					if (fresh.status !== 'ready') {
						throw Object.assign(new Error(fresh.error.message), fresh.error);
					}
					try {
						requireAccess();
						stage = 'restore';
						await workflow.restore(fresh, createStagingAdapter(options.dependencies, requireAccess), requireAccess);
						return report;
					} finally {
						fresh.close();
					}
				});
			});
			if (workflow) return { status: 'restart-required', ...report };
			stage = 'first-run';
			const session = await initialize(access);
			return { ...session, ...report };
		});
	} catch (cause) {
		if (stage === 'restore') throw cause;
		const code = quotaExceeded(cause) || cause.storageCode === 'INSUFFICIENT_STORAGE' ? 'INSUFFICIENT_STORAGE' :
			['RECOVERY_CHANGED', 'COLLECTION_MISMATCH'].includes(cause.code) ? cause.code :
				stage === 'application-access' ? 'EXCLUSIVE_ACCESS_REQUIRED' : 'STORAGE_ACCESS_FAILED';
		throw Object.assign(new Error('Garden reset could not finish.', { cause }), {
			code, restartRequired: started, diagnostics: startupDiagnostics(code, stage, cause),
		});
	}
}
