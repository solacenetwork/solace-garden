import { createMediaService } from '../../services/media.js';
import { traceCamera } from '../../dev/camera/recorder.js';
import { mediaOperations } from './mediaOperations.js';
import { activeMedia, finishInitialization } from './mediaDatabase.js';
import { createCollection, validateCollectionRecord } from '../collection.js';
import { quotaExceeded } from '../../utils/quotaExceeded.js';
import { createEmergencyRecovery } from './emergencyRecovery.js';
import { openExisting } from './databaseLifecycle.js';
import { applicationAccess } from './applicationAccess.js';
import { activate, finishRestoreCleanup, recoverRestore } from './backupActivation.js';
import { createBackupSnapshotSource } from './backupSnapshot.js';
import { startupDiagnostics } from './startupDiagnostics.js';
import {
	CONTROL_DATABASE_NAME,
	CONTROL_STORE_NAME,
	MAIN_CONFIG_ID,
} from './constants.js';
import {
	controlDatabaseExists,
	createControlDatabase,
	isInitialConfiguration,
	validateConfiguration,
	validateControlSchema,
} from './controlDatabase.js';
import {
	discoverDatabaseNames,
	findGardenDatabaseNames,
	openGardenDatabase,
} from './gardenDatabase.js';
import { createGardensRepository } from './gardensRepository.js';
import { createNotesRepository } from './notesRepository.js';
import { createDraftsRepository } from './draftsRepository.js';
import { createListItemsRepository } from './listItemsRepository.js';
import { createLocationsRepository } from './locationsRepository.js';
import { createGardenTypesRepository, seedGardenTypes } from './gardenTypesRepository.js';
import { createGardenTemplatesRepository } from './gardenTemplatesRepository.js';
import { createLocationsService } from '../../services/locations.js';

const RECOVERY_DETAILS = {
	RESTORE_RECOVERY_FAILED: {
		message: 'Garden could not establish safe access to the restored data.',
		action: 'Close other Garden instances and retry. Preserve site data if the problem continues.',
	},
	CONTROL_OPEN_FAILED: {
		message: 'The local storage configuration could not be opened.',
		action: 'Retry. If this continues, preserve this browser profile before seeking help.',
	},
	CONTROL_DATABASE_CHECK_FAILED: {
		message: 'The local storage configuration could not be checked safely.',
		action: 'Retry. If this continues, preserve this browser profile before seeking help.',
	},
	CONTROL_DATABASE_MISSING: {
		message: 'Garden found saved data on this device but couldn\'t open it safely.',
		action: 'Try restarting Garden first. If the problem continues, you can restore a backup or start fresh using the options below.',
	},
	DATABASE_DISCOVERY_UNAVAILABLE: {
		message: 'This browser could not safely check for existing Garden data.',
		action: 'Retry. If this continues, preserve this browser profile and seek recovery help.',
	},
	CONFIGURATION_INVALID: {
		message: 'The saved local database configuration is missing or invalid.',
		action: 'Do not clear site data. Preserve this browser profile and seek recovery help.',
	},
	GARDEN_DATABASE_MISSING: {
		message: 'Garden couldn\'t find your saved data on this device.',
		action: 'Try restarting Garden first. If the problem continues, you can restore a backup or start fresh using the options below.',
	},
	GARDEN_OPEN_FAILED: {
		message: 'The saved Garden database could not be opened safely.',
		action: 'Retry. If this continues, preserve this browser profile before seeking help.',
	},
	INITIALIZATION_INCOMPLETE: {
		message: 'Initial local storage setup was interrupted or could not finish.',
		action: 'Retry to continue setting up the same local database.',
	},
	LOCATION_INITIALIZATION_FAILED: {
		message: 'The required built-in Location could not be prepared safely.',
		action: 'Retry. Existing Garden data has not been replaced or deleted.',
	},
	GARDEN_TYPE_INITIALIZATION_FAILED: {
		message: 'The built-in Garden Type catalog could not be prepared safely.',
		action: 'Retry. Existing Garden data has not been replaced or deleted.',
	},
};

function recoveryRequired(code, stage, cause) {
	return {
		status: 'recovery-required',
		error: {
			code,
			title: 'Garden storage needs attention',
			...RECOVERY_DETAILS[code],
			diagnostics: startupDiagnostics(code, stage, cause),
		},
	};
}

export async function initializeDexieStorage(options = {}) {
	let access;
	try {
		const locks = options.dependencies ? options.dependencies.locks : globalThis.navigator?.locks;
		access = applicationAccess(locks);
		const session = await access.start(() => initialize(options, access, locks));
		if (session.status !== 'ready') access.close();
		return session;
	} catch (error) {
		access?.close();
		return recoveryRequired('RESTORE_RECOVERY_FAILED', 'application-access', error);
	}
}

async function initialize(options, access, locks) {
	const { dependencies, randomUUID, now, openGarden = openGardenDatabase } = options;
	let controlDatabase;
	let gardenDatabase;
	let hasControlDatabase;
	let locationsRepository;
	let gardenTypesRepository;
	let initializationStage = 'control-existence';
	let configuration;
	let orphanNames;
	function recover(code, cause) {
		const result = recoveryRequired(code, initializationStage, cause);
		if (quotaExceeded(cause)) result.error.storageCode = 'INSUFFICIENT_STORAGE';
		const expected = { code, configuration, hasControlDatabase, orphanNames };
		return {
			...result,
			...createEmergencyRecovery(options, expected, locks, owner => initialize(options, owner, locks)),
		};
	}

	try {
		hasControlDatabase = await controlDatabaseExists(dependencies);
	} catch (error) {
		return recover('CONTROL_DATABASE_CHECK_FAILED', error);
	}

	if (access.freshName && !hasControlDatabase) return recover('CONTROL_DATABASE_MISSING');
	if (!hasControlDatabase) {
		let databaseNames;

		try {
			initializationStage = 'database-enumeration';
			databaseNames = await discoverDatabaseNames(dependencies);
		} catch (error) {
			return recover('DATABASE_DISCOVERY_UNAVAILABLE', error);
		}

		orphanNames = findGardenDatabaseNames(databaseNames).sort();
		if (orphanNames.length > 0) {
			return recover('CONTROL_DATABASE_MISSING');
		}
	}

	try {
		if (hasControlDatabase) {
			initializationStage = 'control-open';
			controlDatabase = await openExisting(CONTROL_DATABASE_NAME, dependencies);
			if (!controlDatabase) return recover('CONTROL_DATABASE_MISSING');
		} else {
			initializationStage = 'control-create';
			controlDatabase = createControlDatabase({
				dependencies,
				randomUUID,
				onStage: (stage) => { initializationStage = stage; },
			});
			initializationStage = 'control-open';
			await controlDatabase.open();
		}
		initializationStage = 'control-schema';
		if (!validateControlSchema(controlDatabase)) {
			controlDatabase.close();
			return recover('CONFIGURATION_INVALID');
		}
	} catch (error) {
		controlDatabase?.close();
		return recover('CONTROL_OPEN_FAILED', error);
	}

	try {
		initializationStage = 'configuration-read';
		configuration = await controlDatabase.table(CONTROL_STORE_NAME).get(MAIN_CONFIG_ID);
	} catch (error) {
		controlDatabase.close();
		return recover('CONFIGURATION_INVALID', error);
	}
	initializationStage = 'configuration-validation';

	if (!validateConfiguration(configuration)) {
		controlDatabase.close();
		return recover('CONFIGURATION_INVALID');
	}

	const initializationInProgress = isInitialConfiguration(configuration);
	if (access.freshName && (!initializationInProgress || configuration.activeDatabase !== access.freshName)) {
		controlDatabase.close();
		return recover('CONFIGURATION_INVALID');
	}

	let recovery;
	if (configuration.recoveryState && !initializationInProgress &&
		(locks || configuration.recoveryState.type !== 'staging')) {
		initializationStage = 'restore-recovery';
		try {
			await access.recover(async () => {
				const result = await recoverRestore(controlDatabase, configuration, dependencies);
				configuration = result.configuration;
				gardenDatabase = result.database;
				recovery = result.recovery;
			});
		} catch (error) {
			gardenDatabase?.close();
			controlDatabase.close();
			return recover('RESTORE_RECOVERY_FAILED', error);
		}
	}

	try {
		access.requireAccess?.();
		initializationStage = 'garden-open';
		const allowCreate = initializationInProgress && configuration.activeMediaDatabase === null &&
			!(await controlDatabase.table('collectionRegistry').toArray()).some(row =>
				row.gardenDatabase === configuration.activeDatabase);
		gardenDatabase ??= await openGarden(configuration.activeDatabase, {
			allowCreate,
			dependencies,
		});
		access.requireAccess?.();
		const collection = gardenDatabase.table('collection');
		const collectionId = await gardenDatabase.transaction(initializationInProgress ? 'rw' : 'r', collection, async () => {
			const records = await collection.toArray();
			if (!records.length && allowCreate) {
				const record = configuration.recoveryState.automaticCollection ??
					configuration.recoveryState.collection ?? createCollection();
				validateCollectionRecord(record);
				await collection.add(record);
				return record.collectionId;
			}
			if (records.length !== 1) throw new Error('Expected exactly one Garden collection.');
			validateCollectionRecord(records[0]);
			return records[0].collectionId;
		});
		access.requireAccess?.();
		initializationStage = 'locations';
		locationsRepository = createLocationsRepository(gardenDatabase, { randomUUID });
		const location = await createLocationsService(locationsRepository, { now }).ensureDefault();
		access.requireAccess?.();
		initializationStage = 'garden-types';
		await seedGardenTypes(gardenDatabase);
		gardenTypesRepository = createGardenTypesRepository(gardenDatabase);

		if (initializationInProgress) {
			initializationStage = 'configuration-finalize';
			configuration = await finishInitialization(controlDatabase, gardenDatabase, collectionId, dependencies, access, location.createdAt);
		}
		const media = await activeMedia(controlDatabase, configuration, collectionId, dependencies);
		initializationStage = 'session-create';
		const session = createSession(collectionId, media);
		if (configuration.recoveryState?.type === 'cleanup-pending') {
			// Exclusive recovery drained other sessions. The admission gate
			// remains held through shared lock reacquisition and session setup.
			initializationStage = 'restore-cleanup';
			const cleanup = await finishRestoreCleanup(controlDatabase, configuration, gardenDatabase, dependencies);
			session.recovery = { ...recovery, ...cleanup };
		}
		return session;
	} catch (error) {
		gardenDatabase?.close();

		if (initializationInProgress) {
			return recover('INITIALIZATION_INCOMPLETE', error);
		}

		if (initializationStage === 'restore-cleanup') return recover('RESTORE_RECOVERY_FAILED', error);
		if (initializationStage === 'garden-open' && gardenDatabase) return recover('GARDEN_OPEN_FAILED', error);
		if (initializationStage === 'session-create') return recover('GARDEN_OPEN_FAILED', error);

		return recover(error?.code === 'GARDEN_DATABASE_MISSING'
			? 'GARDEN_DATABASE_MISSING'
			: initializationStage === 'garden-types'
				? 'GARDEN_TYPE_INITIALIZATION_FAILED'
				: gardenDatabase
					? 'LOCATION_INITIALIZATION_FAILED'
					: 'GARDEN_OPEN_FAILED', error);
	} finally {
		controlDatabase.close();
	}

	function createSession(collectionId, media) {
		const repositories = Object.freeze({
			gardens: createGardensRepository(gardenDatabase, { randomUUID, collectionId }),
			notes: createNotesRepository(gardenDatabase, { randomUUID }),
			drafts: createDraftsRepository(gardenDatabase),
			listItems: createListItemsRepository(gardenDatabase, { randomUUID }),
			locations: locationsRepository,
			gardenTypes: gardenTypesRepository,
			gardenTemplates: createGardenTemplatesRepository(gardenDatabase, { randomUUID }),
		});

		function close() {
			gardenDatabase.close();
			access.close();
			if (__DIAGNOSTICS__) traceCamera('session-close');
		}

		return {
			status: 'ready',
			recovery,
			pendingPreferences: configuration.pendingPreferences,
			// Serialize one-time delivery across concurrently starting instances.
			async acknowledgeRestore(applyPreference) {
				if (!configuration.pendingPreferences) return;
				const control = await openExisting(CONTROL_DATABASE_NAME, dependencies);
				try {
					const table = control.table(CONTROL_STORE_NAME);
					return await control.transaction('rw', table, async () => {
						const current = await table.get(MAIN_CONFIG_ID);
						if (!validateConfiguration(current) || current.activeDatabase !== gardenDatabase.name ||
							!gardenDatabase.isOpen()) throw new Error('Restore ownership changed.');
						if (!current.pendingPreferences) return;
						const { showWelcomeAtStartup } = current.pendingPreferences;
						delete current.pendingPreferences;
						await table.put(current);
						return { applied: applyPreference(showWelcomeAtStartup) };
					});
				} finally {
					control?.close();
				}
			},
			async activateRestore(marker, options) {
				try {
					if (options?.authorized !== true) throw new Error('Explicit restore authorization required.');
					return await access.activate(async requireAccess => {
						try {
							return await activate(gardenDatabase, marker, dependencies, () => gardenDatabase.close(), requireAccess);
						} finally {
							if (!gardenDatabase.isOpen()) {
								access.close();
								if (__DIAGNOSTICS__) traceCamera('session-close');
							}
						}
					}, close);
				} catch (cause) {
					throw Object.assign(new Error(cause?.message ?? 'Restore activation failed.', { cause }), {
						code: cause?.code, restartRequired: !gardenDatabase.isOpen(),
					});
				}
			},
			restart() {
				close();
				return initializeDexieStorage({ dependencies, randomUUID, now, openGarden });
			},
			databaseName: configuration.activeDatabase,
			collectionId,
			mediaAvailable: Boolean(media),
			mediaDatabaseName: media?.name ?? null,
			media: createMediaService(mediaOperations({ gardenDatabase, collectionId, media, dependencies, locks }), collectionId, now, randomUUID),
			backupSnapshotSource: createBackupSnapshotSource(gardenDatabase),
			repositories,
			close,
		};
	}
}
