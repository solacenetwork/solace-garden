import {
	prepareIncomingMedia, requireEmptyMedia, requireFreshPair, requirePristineGarden,
	requirePristineRegistry, switchFreshOwnership,
} from './pristineRestore.js';
import { openVerifiedMedia, requireSameCollection, uniqueOwner } from './mediaDatabase.js';
import { validateBackupDataset } from '../../services/backup/datasetValidation.js';
import { datasetFingerprint } from '../../services/backup/fingerprint.js';
import { createStagingAdapter, livePreparation, matchesRestoreMarker } from './backupStaging.js';
import { openExisting, openWithTimeout } from './databaseLifecycle.js';
import { CONTROL_DATABASE_NAME, CONTROL_STORE_NAME, MAIN_CONFIG_ID } from './constants.js';
import { validateConfiguration, validateControlSchema } from './controlDatabase.js';
import { validateGardenSchema } from './gardenDatabase.js';
import { restoreDatabase } from './restoreDatabase.js';

async function fingerprint(db) {
	return datasetFingerprint(await restoreDatabase(db).read());
}

async function verified(name, expected, dependencies, collectionId) {
	const db = await openExisting(name, dependencies);
	try {
		const rows = db && await restoreDatabase(db).read();
		const validation = rows && validateBackupDataset(rows);
		if (!validation?.valid || rows.collection[0].collectionId !== collectionId ||
			datasetFingerprint(rows) !== expected || !db.isOpen()) {
			throw new Error('Restore fingerprint verification failed.');
		}
		return { database: db, warnings: validation.warnings };
	} catch (error) {
		db?.close();
		throw error;
	}
}

// Recheck both pointers and the complete operation inside every control write.
function transition(control, expected, changes, connections, { requireAccess, media, installation } = {}) {
	const table = control.table(CONTROL_STORE_NAME);
	const registry = control.table('collectionRegistry');
	return control.transaction('rw', table, registry, async () => {
		const current = await table.get(MAIN_CONFIG_ID);
		const next = { ...current, ...changes };
		if (!validateConfiguration(current) || !validateConfiguration(next) ||
			current.activeDatabase !== expected.activeDatabase ||
			current.activeMediaDatabase !== expected.activeMediaDatabase ||
			current.previousDatabase !== expected.previousDatabase ||
			!matchesRestoreMarker(current.recoveryState, expected.recoveryState) ||
			connections.some(db => !db.isOpen())) {
			throw new Error('Restore ownership changed.');
		}
		const collectionId = next.recoveryState?.collectionId ?? current.recoveryState?.collectionId;
		const rows = await registry.toArray();
		const fresh = next.recoveryState?.sourceCollectionId ?? current.recoveryState?.sourceCollectionId;
		if (current.recoveryState?.type === 'activating' && next.recoveryState?.type === 'cleanup-pending') {
			delete next.initialInstallation;
		}
		if (fresh && await table.count() !== 1) throw new Error('Ambiguous restore configuration.');
		if (fresh && next.activeDatabase !== current.activeDatabase) {
			await switchFreshOwnership(registry, rows, current, next, media, installation);
		} else if (fresh) {
			requireFreshPair(current, rows);
		} else if (next.activeDatabase !== current.activeDatabase) {
			next.activeMediaDatabase = media?.isOpen() &&
				uniqueOwner(rows, collectionId, current.activeDatabase, media.name) &&
				!next.activeDatabase.endsWith(media.name.slice(-36)) ? media.name : null;
			const owner = rows.find(row => row.collectionId === collectionId);
			if (rows.some(row => row.gardenDatabase === next.activeDatabase ||
				(row !== owner && row.gardenDatabase === current.activeDatabase)) ||
				(current.activeMediaDatabase && owner && owner.gardenDatabase !== current.activeDatabase)) throw new Error('Garden registry conflict.');
			if (owner?.gardenDatabase === current.activeDatabase) {
				await registry.update(collectionId, { gardenDatabase: next.activeDatabase });
			}
		} else if (next.recoveryState?.deleting && rows.some(row => row.gardenDatabase === current.previousDatabase)) {
			throw new Error('Previous Garden still claimed.');
		}
		if (connections.some(db => !db.isOpen()) ||
			(media && next.activeMediaDatabase && !media.isOpen())) throw new Error('Restore connection lost.');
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
	let source, media, incomingMedia;
	try {
		if (!control || !validateControlSchema(control)) throw new Error('Invalid control database.');
		source = await openExisting(database.name, dependencies);
		if (!source || !database.isOpen()) throw new Error('Original database unavailable.');
		const { collectionId: sourceCollectionId } = await source.table('collection').get('main');
		const { collectionId } = await prepared.db.table('collection').get('main');
		const fresh = sourceCollectionId !== collectionId;
		const config = await control.table(CONTROL_STORE_NAME).get(MAIN_CONFIG_ID);
		if (fresh && (!validateConfiguration(config) || config.activeDatabase !== database.name ||
			!matchesRestoreMarker(config.recoveryState, state))) throw new Error('Restore ownership changed.');
		const previousMediaDatabase = config.activeMediaDatabase;
		if (fresh) {
			// Reject known mismatches while the original session is still usable.
			requirePristineGarden(await restoreDatabase(source).read(), config);
			requirePristineRegistry(config, await control.table('collectionRegistry').toArray(), collectionId);
			media = await openVerifiedMedia(previousMediaDatabase, sourceCollectionId, dependencies);
			await requireEmptyMedia(media, config.initialInstallation);
		}
		// Drain outstanding writes and recheck the exact snapshots under both locks.
		close();
		const rows = await restoreDatabase(source).read();
		requireSameCollection(sourceCollectionId, rows.collection[0]?.collectionId);
		if (fresh) requirePristineGarden(rows, config);
		const sourceFingerprint = datasetFingerprint(rows);
		const incoming = await restoreDatabase(prepared.db).read();
		if (datasetFingerprint(incoming) !== state.fingerprint) throw new Error('Ineligible staging database.');
		requireSameCollection(collectionId, incoming.collection[0]?.collectionId);
		const connections = [source, prepared.db];
		if (fresh) {
			requireAccess();
			incomingMedia = await prepareIncomingMedia(control, config, collectionId, dependencies, requireAccess);
			await requireEmptyMedia(media, config.initialInstallation);
			requirePristineGarden(await restoreDatabase(source).read(), config);
			connections.push(media, incomingMedia);
		} else {
			media = await openVerifiedMedia(previousMediaDatabase, collectionId, dependencies);
		}
		await transition(control, {
			activeMediaDatabase: previousMediaDatabase,
			activeDatabase: database.name, previousDatabase: null, recoveryState: state,
		}, {
			activeDatabase: state.databaseName, previousDatabase: database.name,
			...(fresh && { activeMediaDatabase: incomingMedia.name }),
			recoveryState: {
				...state, type: 'activating', collectionId, previousMediaDatabase, sourceFingerprint,
				...(fresh && { sourceCollectionId, incomingMediaDatabase: incomingMedia.name }),
			},
		}, connections, {
			requireAccess, media: incomingMedia ?? media, installation: config.initialInstallation,
		});
		prepared.db.close();
		return { status: 'restart-required' };
	} finally {
		incomingMedia?.close();
		media?.close();
		source?.close();
		control?.close();
	}
}

async function retire(control, config, active, dependencies) {
	const state = config.recoveryState;
	let previous;
	try {
		previous = await openWithTimeout(config.previousDatabase, dependencies);
		if (previous === undefined) return config;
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
				({ database, warnings } = await verified(config.activeDatabase, state.fingerprint, dependencies, state.collectionId));
			} catch {
				const originalId = state.sourceCollectionId ?? state.collectionId;
				({ database } = await verified(config.previousDatabase, state.sourceFingerprint, dependencies, originalId));
				const media = await openVerifiedMedia(state.previousMediaDatabase, originalId, dependencies);
				try {
					const configuration = await transition(control, config, {
						activeDatabase: config.previousDatabase, previousDatabase: null, recoveryState: null,
					}, [database], { media });
					return { configuration, database, recovery: { status: 'rolled-back' } };
				} finally {
					media?.close();
				}
			}
			config = await transition(control, config, {
				recoveryState: { ...state, type: 'cleanup-pending' },
				pendingPreferences: { showWelcomeAtStartup: state.showWelcomeAtStartup },
			}, [database]);
		} else {
			// Accepted data may already contain new user writes.
			database = await openExisting(config.activeDatabase, dependencies);
			const rows = database && await restoreDatabase(database).read();
			const validation = rows && validateBackupDataset(rows);
			if (!validation?.valid || rows.collection[0].collectionId !== state.collectionId) {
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
		current.activeMediaDatabase !== configuration.activeMediaDatabase ||
		!matchesRestoreMarker(current.recoveryState, configuration.recoveryState) ||
		!database.isOpen()) throw new Error('Cleanup ownership changed.');
	return { status: configuration.previousDatabase ? 'cleanup-pending' : 'accepted' };
}
