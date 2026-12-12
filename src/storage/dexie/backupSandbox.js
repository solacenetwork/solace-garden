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

	function checkOpen() {
		if (!db.isOpen()) throw new Error('Sandbox connection lost. Ownership cannot be re-established by name.');
		if (!validateGardenSchema(db)) throw new Error('Sandbox schema mismatch.');
	}

	return {
		name, schemaVersion: db.verno,
		async write(dataset, signal) {
			checkOpen();
			await db.transaction('rw', stores, async transaction => {
				const cancel = () => transaction.abort();
				signal?.addEventListener('abort', cancel, { once: true });
				try {
					for (const store of stores) {
						signal?.throwIfAborted();
						const table = transaction.table(store);
						if (await table.count()) throw new Error('Sandbox must be empty.');
						await table.bulkAdd(dataset[store]);
					}
					signal?.throwIfAborted();
				} finally {
					signal?.removeEventListener('abort', cancel);
				}
			});
		},
		async read() {
			checkOpen();
			return db.transaction('r', stores, async transaction => {
				const rows = await Promise.all(stores.map(store => transaction.table(store).toArray()));
				return Object.fromEntries(stores.map((store, index) => [store, rows[index]]));
			});
		},
		async inspect(store, offset) {
			checkOpen();
			if (!stores.includes(store) || !Number.isSafeInteger(offset) || offset < 0) throw new RangeError('Invalid record selection.');
			return db.transaction('r', store, async () => {
				const table = db.table(store);
				const total = await table.count();
				const record = await table.offset(offset).first();
				return { store, offset, total, record };
			});
		},
		async remove() {
			// Dexie closes on version changes. Never reopen or delete a replacement.
			if (!db.isOpen()) throw new Error('Sandbox ownership lost.');
			const blocked = new Promise((_, reject) => {
				db.on('blocked', () => reject(new Error('Sandbox deletion blocked by another connection.')));
			});
			try {
				await Promise.race([db.delete(), blocked]);
			} finally {
				db.close();
			}
		},
	};
}
