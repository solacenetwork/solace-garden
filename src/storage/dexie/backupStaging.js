import Dexie from 'dexie';
import { createUUID } from '../../utils/uuid.js';
import { CONTROL_DATABASE_NAME, CONTROL_STORE_NAME, MAIN_CONFIG_ID } from './constants.js';
import { isStagingConfiguration, validateConfiguration, validateControlSchema } from './controlDatabase.js';
import { createGardenDatabaseName } from './databaseNames.js';
import { createGardenDatabase, databaseExists, validateGardenSchema } from './gardenDatabase.js';
import { restoreDatabase } from './restoreDatabase.js';

const liveOperations = new Set();

function matches(current, expected) {
	return current === expected || (current && expected &&
		current.operationId === expected.operationId && current.databaseName === expected.databaseName &&
		current.sourceDatabase === expected.sourceDatabase && current.phase === expected.phase &&
		current.type === expected.type);
}

function cleanupFailure(marker, cause, originalError) {
	return Object.assign(new Error('Staging cleanup could not be confirmed.', { cause }),
		{ code: 'STAGING_CLEANUP_FAILED', marker, originalError });
}

export function createStagingAdapter(dependencies) {
	async function withControl(action) {
		// Dynamic opens never initialize missing control data or upgrade an existing schema.
		const control = new Dexie(CONTROL_DATABASE_NAME, dependencies);
		try {
			await control.open();
			if (!validateControlSchema(control)) throw new Error('Invalid control schema.');
			const table = control.table(CONTROL_STORE_NAME);
			async function read() {
				const config = await table.get(MAIN_CONFIG_ID);
				if (!validateConfiguration(config) || config.previousDatabase !== null ||
					(config.recoveryState !== null && !isStagingConfiguration(config))) {
					throw new Error('Configuration unavailable for staging.');
				}
				return config;
			}
			function transition(expected, next) {
				return control.transaction('rw', table, async () => {
					const config = await read();
					if (!matches(config.recoveryState, expected) ||
						(next && !isStagingConfiguration({ ...config, recoveryState: next }))) {
						throw new Error('Staging ownership changed.');
					}
					await table.update(MAIN_CONFIG_ID, { recoveryState: next });
				});
			}
			return await action(read, transition);
		} finally {
			control.close();
		}
	}

	function exclusive(action) {
		const locks = globalThis.navigator?.locks;
		return locks ? locks.request('solace-garden-staging', () => withControl(action)) : withControl(action);
	}

	function stage(signal, verify) {
		return exclusive(async (read, transition) => {
			signal?.throwIfAborted();
			const { activeDatabase, recoveryState } = await read();
			if (recoveryState) throw new Error('Staging already pending.');
			const operationId = createUUID();
			const databaseName = createGardenDatabaseName(() => operationId);
			if (await databaseExists(databaseName, dependencies)) throw new Error('Staging name already in use.');
			const db = createGardenDatabase(databaseName, dependencies);
			let created = false;
			db.on('populate', () => { created = true; });
			let marker = { type: 'staging', sourceDatabase: activeDatabase, operationId, databaseName, phase: 'reserved' };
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
				const verified = { ...marker, phase: 'verified' };
				await transition(marker, verified);
				marker = verified;
				signal?.throwIfAborted();
				return { marker, comparison };
			} catch (originalError) {
				if (!reserved) throw originalError;
				try {
					if (!matches((await read()).recoveryState, marker)) throw new Error('Staging ownership lost.');
					if (created && db.isOpen()) await restoreDatabase(db).remove();
					else if (created && await databaseExists(databaseName, dependencies)) throw new Error('Staging connection lost.');
					await transition(marker, null);
				} catch (cause) {
					throw cleanupFailure(marker, cause, originalError);
				}
				throw originalError;
			} finally {
				liveOperations.delete(operationId);
				db.close();
			}
		});
	}

	function discard(expected) {
		return exclusive(async (read, transition) => {
			const { recoveryState: marker } = await read();
			if (!marker || !matches(marker, expected)) throw new Error('Staging ownership changed.');
			if (liveOperations.has(marker.operationId)) throw new Error('Staging still running.');
			const db = new Dexie(marker.databaseName, dependencies);
			try {
				if (await databaseExists(marker.databaseName, dependencies)) {
					if (marker.phase === 'reserved') throw new Error('Staging creation was never confirmed.');
					await db.open();
					if (!validateGardenSchema(db)) throw new Error('Unexpected staging schema.');
					if (!matches((await read()).recoveryState, marker)) throw new Error('Staging ownership lost.');
					await restoreDatabase(db).remove();
				}
				await transition(marker, null);
			} catch (cause) {
				throw cleanupFailure(marker, cause);
			} finally {
				db.close();
			}
		});
	}

	return { stage, discard, inspect: () => withControl(async read => (await read()).recoveryState) };
}
