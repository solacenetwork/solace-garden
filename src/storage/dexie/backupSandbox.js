import { restoreDatabase } from './restoreDatabase.js';
import { createUUID } from '../../utils/uuid.js';
import { createGardenDatabase, databaseExists, validateGardenSchema } from './gardenDatabase.js';
import { GARDEN_STORES } from './constants.js';

const stores = Object.keys(GARDEN_STORES);

// This factory accepts no caller-supplied database name. Only a connection
// proven to have created a new database can acquire write/delete capabilities.
export async function createEmptySandbox({ dependencies, signal } = {}) {
	const name = `solace-garden-sandbox-${createUUID()}`;
	signal?.throwIfAborted();
	if (await databaseExists(name, dependencies)) throw new Error('Sandbox name already in use.');
	signal?.throwIfAborted();
	const db = createGardenDatabase(name, dependencies);
	let created = false;
	db.on('populate', () => { created = true; });
	try {
		await db.open();
		if (!created) throw new Error('Sandbox creation could not be verified.');
	} catch (error) {
		db.close();
		throw error;
	}

	return {
		...restoreDatabase(db),
		async inspect(store, offset) {
			if (!db.isOpen() || !validateGardenSchema(db)) throw new Error('Sandbox unavailable.');
			if (!stores.includes(store) || !Number.isSafeInteger(offset) || offset < 0) throw new RangeError('Invalid record selection.');
			return db.transaction('r', store, async () => {
				const table = db.table(store);
				const total = await table.count();
				const record = await table.offset(offset).first();
				return { store, offset, total, record };
			});
		},
	};
}
