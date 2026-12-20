import { withStagingLock } from './applicationAccess.js';
import { openExisting } from './databaseLifecycle.js';
import { datasetFingerprint } from '../../services/backup/fingerprint.js';
import { createUUID } from '../../utils/uuid.js';
import { CONTROL_DATABASE_NAME, CONTROL_STORE_NAME, MAIN_CONFIG_ID } from './constants.js';
import { isStagingConfiguration, validateConfiguration, validateControlSchema } from './controlDatabase.js';
import { createGardenDatabaseName } from './databaseNames.js';
import { createGardenDatabase, databaseExists, validateGardenSchema } from './gardenDatabase.js';
import { restoreDatabase } from './restoreDatabase.js';

// Only the marker returned by this live preparation can authorize activation.
const preparations = new WeakMap();

export function livePreparation(marker) {
	const preparation = preparations.get(marker);
	if (!preparation?.db.isOpen() || !matchesRestoreMarker(preparation.marker, marker)) {
		throw new Error('Verified staging ownership lost.');
	}
	return preparation;
}

const liveOperations = new Set();
const pendingDeletes = new Set();

export function matchesRestoreMarker(current, expected) {
	return current === expected || (current && expected &&
		current.sourceCollectionId === expected.sourceCollectionId && current.incomingMediaDatabase === expected.incomingMediaDatabase &&
		current.collectionId === expected.collectionId && current.previousMediaDatabase === expected.previousMediaDatabase &&
		current.operationId === expected.operationId && current.databaseName === expected.databaseName &&
		current.sourceDatabase === expected.sourceDatabase && current.phase === expected.phase &&
		current.showWelcomeAtStartup === expected.showWelcomeAtStartup &&
		current.sourceFingerprint === expected.sourceFingerprint && current.deleting === expected.deleting &&
		current.type === expected.type && current.fingerprint === expected.fingerprint);
}

function cleanupFailure(marker, cause, originalError) {
	return Object.assign(new Error('Staging cleanup could not be confirmed.', { cause }),
		{ code: 'STAGING_CLEANUP_FAILED', marker, originalError });
}

export function createStagingAdapter(dependencies, requireHeldAccess) {
	async function withControl(action) {
		const control = await openExisting(CONTROL_DATABASE_NAME, dependencies);
		if (!control) throw new Error('Missing staging control database.');
		try {
			if (!validateControlSchema(control)) throw new Error('Invalid control schema.');
			const table = control.table(CONTROL_STORE_NAME);
			async function read() {
				const config = await table.get(MAIN_CONFIG_ID);
				if (await table.count() !== 1 || !validateConfiguration(config) || config.previousDatabase !== null ||
					(config.recoveryState !== null && !isStagingConfiguration(config))) {
					throw new Error('Configuration unavailable for staging.');
				}
				return config;
			}
			function transition(expected, next) {
				return control.transaction('rw', table, async () => {
					const config = await read();
					if (!matchesRestoreMarker(config.recoveryState, expected) ||
						(next && !isStagingConfiguration({ ...config, recoveryState: next }))) {
						throw new Error('Staging ownership changed.');
					}
					requireHeldAccess?.();
					await table.update(MAIN_CONFIG_ID, { recoveryState: next });
				});
			}
			return await action(read, transition);
		} finally {
			control.close();
		}
	}

	function exclusive(action) {
		// Emergency recovery already holds the staging lock across reset and activation.
		if (requireHeldAccess) {
			requireHeldAccess();
			return withControl(action);
		}
		const locks = dependencies ? dependencies.locks : globalThis.navigator?.locks;
		return withStagingLock(locks, () => withControl(action));
	}

	let live;

	function release(expected) {
		if (!live || !matchesRestoreMarker(live.marker, expected)) return false;
		live.db.close();
		live = undefined;
		return true;
	}

	// Only the transaction that moves the marker into discarding can issue
	// deleteDatabase. A blocked event is a notification, not a terminal result.
	async function remove(db, marker, read, transition) {
		const deleting = { ...marker, phase: 'discarding' };
		await transition(marker, deleting);
		if (!matchesRestoreMarker((await read()).recoveryState, deleting) || !db.isOpen()) {
			throw new Error('Staging ownership lost before deletion.');
		}
		const blocked = new Promise(resolve => {
			db.on('blocked', () => resolve({ status: 'pending', marker: { ...deleting } }));
		});
		requireHeldAccess?.();
		const completion = db.delete().then(async () => {
			// The original control connection may be closed by the time a
			// blocker releases. Never clear a newer owner's recovery marker.
			await withControl((_, update) => update(deleting, null));
			return { status: 'discarded' };
		}).finally(() => pendingDeletes.delete(marker.operationId));
		pendingDeletes.add(marker.operationId);
		return Promise.race([completion, blocked]);
	}

	function stage(signal, fingerprint, verify, showWelcomeAtStartup) {
		return exclusive(async (read, transition) => {
			signal?.throwIfAborted();
			const { activeDatabase, recoveryState } = await read();
			if (recoveryState) throw new Error('Staging already pending.');
			if (live) release(live.marker);
			const operationId = createUUID();
			const databaseName = createGardenDatabaseName(() => operationId);
			if (await databaseExists(databaseName, dependencies)) throw new Error('Staging name already in use.');
			const db = createGardenDatabase(databaseName, dependencies);
			let created = false;
			db.on('populate', () => { created = true; });
			let marker = { type: 'staging', sourceDatabase: activeDatabase, operationId, databaseName, fingerprint, showWelcomeAtStartup, phase: 'reserved' };
			signal?.throwIfAborted();
			liveOperations.add(operationId);
			let reserved = false;
			try {
				await transition(null, marker);
				reserved = true;
				signal?.throwIfAborted();
				await db.open();
				if (!created) throw new Error('Staging creation could not be verified.');
				const owned = { ...marker, phase: 'owned' };
				await transition(marker, owned);
				marker = owned;
				const comparison = await verify(restoreDatabase(db));
				signal?.throwIfAborted();
				if (!db.isOpen()) throw new Error('Staging connection lost.');
				const verified = { ...marker, phase: 'verified' };
				await transition(marker, verified);
				marker = verified;
				signal?.throwIfAborted();
				live = { db, marker: { ...marker } };
				preparations.set(marker, live);
				return { marker, comparison };
			} catch (originalError) {
				if (!reserved) throw originalError;
				try {
					if (created && db.isOpen()) {
						const result = await remove(db, marker, read, transition);
						if (result.status === 'pending') {
							marker = result.marker;
							throw new Error('Staging deletion pending.');
						}
					} else if (created && await databaseExists(databaseName, dependencies)) {
						throw new Error('Staging connection lost.');
					} else {
						await transition(marker, null);
					}
				} catch (cause) {
					throw cleanupFailure(marker, cause, originalError);
				}
				throw originalError;
			} finally {
				liveOperations.delete(operationId);
				if (live?.db !== db) db.close();
			}
		});
	}

	// An open probe queues behind a prior delete, including in another tab.
	// A timeout cannot establish absence and must leave the marker intact.
	async function probe(marker) {
		if (marker.phase !== 'discarding') return databaseExists(marker.databaseName, dependencies);
		if (pendingDeletes.has(marker.operationId)) return undefined;
		let timer;
		try {
			return await Promise.race([
				databaseExists(marker.databaseName, dependencies),
				new Promise(resolve => { timer = setTimeout(resolve, 1000); }),
			]);
		} finally {
			clearTimeout(timer);
		}
	}

	function discard(expected) {
		return exclusive(async (read, transition) => {
			const { recoveryState: marker } = await read();
			if (!marker || !matchesRestoreMarker(marker, expected)) throw new Error('Staging ownership changed.');
			if (liveOperations.has(marker.operationId)) throw new Error('Staging still running.');

			async function abandon(reason) {
				await transition(marker, null);
				return {
					status: 'abandoned',
					diagnostics: { databaseName: marker.databaseName, operationId: marker.operationId, phase: marker.phase, reason },
					warnings: [{ code: 'STAGING_PRESERVED', message: 'A possible staging database was left untouched. Restore can continue.' }],
				};
			}

			const original = live?.db.isOpen() && matchesRestoreMarker(live.marker, marker);
			if (live && !original) release(live.marker);
			let db;
			try {
				if (original) {
					db = live.db;
					live = undefined;
				} else {
					const exists = await probe(marker);
					if (exists === undefined) return { status: 'pending', marker };
					if (!exists) {
						await transition(marker, null);
						return { status: 'missing' };
					}
					if (marker.phase === 'discarding') return await abandon('DELETE_UNCONFIRMED');
					if (marker.phase === 'reserved') return await abandon('CREATION_UNCONFIRMED');
					if (!marker.fingerprint) return await abandon('MISSING_FINGERPRINT');
					db = await openExisting(marker.databaseName, dependencies);
					if (!db) {
						await transition(marker, null);
						return { status: 'missing' };
					}
					if (!validateGardenSchema(db)) return await abandon('UNEXPECTED_SCHEMA');
					const rows = await restoreDatabase(db).read();
					if (Object.values(rows).every(records => !records.length)) return await abandon('EMPTY_TARGET');
					let fingerprint;
					try {
						fingerprint = datasetFingerprint(rows);
					} catch {
						return await abandon('UNSUPPORTED_CONTENT');
					}
					if (marker.fingerprint !== fingerprint) return await abandon('FINGERPRINT_MISMATCH');
				}
				return await remove(db, marker, read, transition);
			} catch (cause) {
				throw cleanupFailure(marker, cause);
			} finally {
				db?.close();
			}
		});
	}

	return { stage, discard, release, inspect: () => withControl(async read => (await read()).recoveryState) };
}
