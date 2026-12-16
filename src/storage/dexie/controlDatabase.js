import Dexie from 'dexie';
import {
	CONFIG_VERSION,
	CONTROL_DATABASE_NAME,
	CONTROL_DATABASE_VERSION,
	CONTROL_STORE_NAME,
	MAIN_CONFIG_ID,
} from './constants.js';
import { createGardenDatabaseName, isGardenDatabaseName } from './databaseNames.js';
import { probeDatabaseExists } from './databaseProbe.js';

const INITIALIZING_STATE = 'initializing';

export function createInitialConfig(randomUUID) {
	const activeDatabase = createGardenDatabaseName(randomUUID);

	return {
		id: MAIN_CONFIG_ID,
		configVersion: CONFIG_VERSION,
		activeDatabase,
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
	});

	// Dexie's populate event runs in the database-creation transaction. Writing
	// the pointer and its initialization marker here avoids a blank control
	// database if the first startup is interrupted.
	database.on('populate', (transaction) => {
		onStage('configuration-populate-uuid');
		const configuration = initialRecord ?? createInitialConfig(randomUUID);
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
	const stores = Array.from(database.backendDB().objectStoreNames);
	return (
		database.verno === CONTROL_DATABASE_VERSION &&
		stores.length === 1 &&
		stores[0] === CONTROL_STORE_NAME
	);
}

export async function markInitializationComplete(database, freshName, requireAccess) {
	const table = database.table(CONTROL_STORE_NAME);
	async function finalize() {
		const updated = await table.update(MAIN_CONFIG_ID, { recoveryState: null });
		if (updated !== 1) throw new Error('The active database pointer could not be finalized.');
	}

	if (!freshName) return finalize();
	return database.transaction('rw', table, async () => {
		const current = await table.get(MAIN_CONFIG_ID);
		if (!validateConfiguration(current) || !isInitialConfiguration(current) ||
			current.activeDatabase !== freshName) throw new Error('Fresh installation changed.');
		requireAccess();
		await finalize();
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
