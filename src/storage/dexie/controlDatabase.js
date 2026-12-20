import { createCollection } from '../collection.js';
import Dexie from 'dexie';
import {
	CONFIG_VERSION,
	CONTROL_DATABASE_NAME,
	CONTROL_DATABASE_VERSION,
	CONTROL_STORE_NAME,
	MAIN_CONFIG_ID,
} from './constants.js';
import { createGardenDatabaseName, isGardenDatabaseName, UUID_PATTERN } from './databaseNames.js';
import { probeDatabaseExists } from './databaseProbe.js';

const INITIALIZING_STATE = 'initializing';

export function createInitialConfig(randomUUID) {
	const activeDatabase = createGardenDatabaseName(randomUUID);

	return {
		id: MAIN_CONFIG_ID,
		configVersion: CONFIG_VERSION,
		activeDatabase,
		activeMediaDatabase: null,
		previousDatabase: null,
		recoveryState: {
			type: INITIALIZING_STATE,
			databaseName: activeDatabase,
		},
	};
}

export function createControlDatabase({ dependencies, randomUUID, initialRecord, onStage = () => {} } = {}) {
	const database = new Dexie(CONTROL_DATABASE_NAME, dependencies);
	database.version(CONTROL_DATABASE_VERSION).stores({
		[CONTROL_STORE_NAME]: 'id',
		collectionRegistry: 'collectionId',
	});

	// Dexie's populate event runs in the database-creation transaction. Writing
	// the pointer and its initialization marker here avoids a blank control
	// database if the first startup is interrupted.
	database.on('populate', (transaction) => {
		onStage('configuration-populate-uuid');
		const configuration = initialRecord ?? createInitialConfig(randomUUID);
		// Only automatic first-run creation can establish fresh restore eligibility.
		if (!initialRecord) configuration.recoveryState.automaticCollection = createCollection();
		onStage('configuration-populate-write');
		return transaction.table(CONTROL_STORE_NAME).add(configuration);
	});

	return database;
}

export function controlDatabaseExists(dependencies) {
	return probeDatabaseExists(CONTROL_DATABASE_NAME, dependencies);
}

export function isInitialConfiguration(record) {
	return (
		record?.recoveryState?.type === INITIALIZING_STATE &&
		record.recoveryState.databaseName === record.activeDatabase
	);
}

export function validateConfiguration(record) {
	if (!record || record.id !== MAIN_CONFIG_ID) {
		return false;
	}

	if (
		record.configVersion !== CONFIG_VERSION ||
		!isGardenDatabaseName(record.activeDatabase) ||
		(record.previousDatabase !== null &&
			!isGardenDatabaseName(record.previousDatabase))
	) {
		return false;
	}

	if (record.previousDatabase === null) {
		return record.recoveryState === null || isInitialConfiguration(record) || isStagingConfiguration(record);
	}
	const state = record.recoveryState;
	if (state?.sourceCollectionId !== undefined || state?.incomingMediaDatabase !== undefined) {
		if (!UUID_PATTERN.test(state.sourceCollectionId) || !UUID_PATTERN.test(state.collectionId) ||
			state.sourceCollectionId === state.collectionId || state.incomingMediaDatabase !== record.activeMediaDatabase ||
			typeof state.incomingMediaDatabase !== 'string' || typeof state.previousMediaDatabase !== 'string' ||
			state.incomingMediaDatabase === state.previousMediaDatabase) return false;
	}
	return ['activating', 'cleanup-pending'].includes(state?.type) &&
		(state.deleting === undefined || (state.type === 'cleanup-pending' && state.deleting === true)) &&
		state.phase === 'verified' && state.databaseName === record.activeDatabase &&
		state.sourceDatabase === record.previousDatabase && record.activeDatabase !== record.previousDatabase &&
		typeof state.operationId === 'string' && state.databaseName === createGardenDatabaseName(() => state.operationId) &&
		typeof state.showWelcomeAtStartup === 'boolean' &&
		[state.fingerprint, state.sourceFingerprint].every(value =>
			typeof value === 'string' && /^sha256:[0-9a-f]{64}$/.test(value));
}

export function validateControlSchema(database) {
	const db = database.backendDB();
	const keys = { configuration: 'id', collectionRegistry: 'collectionId' };
	if (database.verno !== CONTROL_DATABASE_VERSION || db.objectStoreNames.length !== 2 ||
		!Object.keys(keys).every(name => db.objectStoreNames.contains(name))) return false;
	const transaction = db.transaction(Object.keys(keys));
	return Object.entries(keys).every(([name, key]) => {
		const store = transaction.objectStore(name);
		return store.keyPath === key && !store.autoIncrement && !store.indexNames.length;
	});
}

export function isStagingConfiguration(record) {
	const state = record?.recoveryState;
	return state?.type === 'staging' &&
		['reserved', 'owned', 'verified', 'discarding'].includes(state.phase) &&
		record.previousDatabase === null &&
		state.sourceDatabase === record.activeDatabase &&
		isGardenDatabaseName(state.databaseName) &&
		state.databaseName !== record.activeDatabase &&
		typeof state.operationId === 'string' &&
		state.databaseName === createGardenDatabaseName(() => state.operationId);
}
