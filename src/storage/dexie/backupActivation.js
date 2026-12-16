import { validateBackupDataset } from '../../services/backup/datasetValidation.js';
import { datasetFingerprint } from '../../services/backup/fingerprint.js';
import { createStagingAdapter, livePreparation, matchesRestoreMarker } from './backupStaging.js';
import { openExisting } from './databaseLifecycle.js';
import { CONTROL_DATABASE_NAME, CONTROL_STORE_NAME, MAIN_CONFIG_ID } from './constants.js';
import { validateConfiguration, validateControlSchema } from './controlDatabase.js';
import { validateGardenSchema } from './gardenDatabase.js';
import { restoreDatabase } from './restoreDatabase.js';

async function fingerprint(db) {
	return datasetFingerprint(await restoreDatabase(db).read());
}

async function verified(name, expected, dependencies) {
	const db = await openExisting(name, dependencies);
	try {
		const rows = db && await restoreDatabase(db).read();
		const validation = rows && validateBackupDataset(rows);
		if (!validation?.valid || datasetFingerprint(rows) !== expected || !db.isOpen()) {
			throw new Error('Restore fingerprint verification failed.');
		}
		return { database: db, warnings: validation.warnings };
	} catch (error) {
		db?.close();
		throw error;
	}
}

// Recheck both pointers and the complete operation inside every control write.
function transition(control, expected, changes, connections, requireAccess) {
	const table = control.table(CONTROL_STORE_NAME);
	return control.transaction('rw', table, async () => {
		const current = await table.get(MAIN_CONFIG_ID);
		const next = { ...current, ...changes };
		if (!validateConfiguration(current) || !validateConfiguration(next) ||
			current.activeDatabase !== expected.activeDatabase ||
			current.previousDatabase !== expected.previousDatabase ||
			!matchesRestoreMarker(current.recoveryState, expected.recoveryState) ||
			connections.some(db => !db.isOpen())) {
			throw new Error('Restore ownership changed.');
		}
		requireAccess?.();
		await table.put(next);
		return next;
	});
}

export async function activate(database, marker, dependencies, close, requireAccess) {
	const prepared = livePreparation(marker);
	const state = prepared.marker;
	if (!database.isOpen() || state.phase !== 'verified' || state.sourceDatabase !== database.name) {
		throw new Error('Ineligible staging database.');
	}
	const control = await openExisting(CONTROL_DATABASE_NAME, dependencies);
	let source;
	try {
		if (!control || !validateControlSchema(control)) throw new Error('Invalid control database.');
		source = await openExisting(database.name, dependencies);
		if (!source || !database.isOpen()) throw new Error('Original database unavailable.');
		// Stop new repository work. The all-store read queues behind outstanding
		// IndexedDB writes, including transactions on the closing connection.
		close();
		const sourceFingerprint = await fingerprint(source);
		if (await fingerprint(prepared.db) !== state.fingerprint) throw new Error('Ineligible staging database.');
		await transition(control, {
			activeDatabase: database.name, previousDatabase: null, recoveryState: state,
		}, {
			activeDatabase: state.databaseName, previousDatabase: database.name,
			recoveryState: { ...state, type: 'activating', sourceFingerprint },
		}, [source, prepared.db], requireAccess);
		prepared.db.close();
		return { status: 'restart-required' };
	} finally {
		source?.close();
		control?.close();
	}
}

async function retire(control, config, active, dependencies) {
	const state = config.recoveryState;
	// A previous blocked deletion may still be queued. Bound the wait and
	// close a late connection without ever issuing a late delete.
	let timer;
	const opening = openExisting(config.previousDatabase, dependencies);
	let previous;
	try {
		previous = await Promise.race([opening, new Promise(resolve => {
			timer = setTimeout(resolve, 1000);
		})]);
		if (previous === undefined) {
			opening.then(db => db?.close(), () => {});
			return config;
		}
		if (previous) {
			// Once a deletion may have run, a surviving name could be a
			// replacement even if every record matches. Only reconcile absence.
			if (state.deleting || await fingerprint(previous) !== state.sourceFingerprint) return config;
			config = await transition(control, config, {
				recoveryState: { ...state, deleting: true },
			}, [active, previous]);
			if (!active.isOpen() || !previous.isOpen()) return config;
			const blocked = new Promise(resolve => previous.on('blocked', () => resolve(false)));
			try {
				if (!await Promise.race([previous.delete().then(() => true), blocked])) return config;
			} catch {
				// A terminal error, unlike a blocked notification, permits retry.
				return await transition(control, config, { recoveryState: state }, [active]);
			}
		}
		return await transition(control, config, { previousDatabase: null, recoveryState: null }, [active]);
	} catch {
		// Deletion and marker clearance are independently retryable.
		return config;
	} finally {
		clearTimeout(timer);
		previous?.close();
	}
}

export async function recoverRestore(control, config, dependencies) {
	const state = config.recoveryState;
	let database, warnings;
	try {
		if (state.type === 'staging') {
			database = await openExisting(config.activeDatabase, dependencies);
			if (!database || !validateGardenSchema(database)) throw new Error('Original database unavailable.');
			const result = await createStagingAdapter(dependencies).discard(state);
			return { configuration: config, database, recovery: result };
		}
		if (state.type === 'activating') {
			try {
				({ database, warnings } = await verified(config.activeDatabase, state.fingerprint, dependencies));
			} catch {
				({ database } = await verified(config.previousDatabase, state.sourceFingerprint, dependencies));
				const configuration = await transition(control, config, {
					activeDatabase: config.previousDatabase, previousDatabase: null, recoveryState: null,
				}, [database]);
				return { configuration, database, recovery: { status: 'rolled-back' } };
			}
			config = await transition(control, config, {
				recoveryState: { ...state, type: 'cleanup-pending' },
				pendingPreferences: { showWelcomeAtStartup: state.showWelcomeAtStartup },
			}, [database]);
		} else {
			// Accepted data may already contain new user writes.
			database = await openExisting(config.activeDatabase, dependencies);
			const validation = database && validateBackupDataset(await restoreDatabase(database).read());
			if (!validation?.valid) {
				throw new Error('Accepted database unavailable.');
			}
			warnings = validation.warnings;
		}
		const messages = [...new Set(warnings.map(warning => warning.message))];
		return { configuration: config, database, recovery: { recordWarnings: messages } };
	} catch (error) {
		database?.close();
		throw error;
	}
}

export async function finishRestoreCleanup(control, config, database, dependencies) {
	if (config.recoveryState?.type !== 'cleanup-pending' || database.name !== config.activeDatabase) {
		throw new Error('Restore cleanup is not authorized.');
	}
	const configuration = await retire(control, config, database, dependencies);
	const current = await control.table(CONTROL_STORE_NAME).get(MAIN_CONFIG_ID);
	if (!validateConfiguration(current) || current.activeDatabase !== configuration.activeDatabase ||
		current.previousDatabase !== configuration.previousDatabase ||
		!matchesRestoreMarker(current.recoveryState, configuration.recoveryState) ||
		!database.isOpen()) throw new Error('Cleanup ownership changed.');
	return { status: configuration.previousDatabase ? 'cleanup-pending' : 'accepted' };
}
