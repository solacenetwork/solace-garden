import { GARDEN_STORES } from './constants.js';
import { validateGardenSchema } from './gardenDatabase.js';

const stores = Object.keys(GARDEN_STORES);

export function restoreDatabase(db) {
	function checkOpen() {
		if (!db.isOpen()) throw new Error('Restore database connection lost. Ownership cannot be re-established by name.');
		if (!validateGardenSchema(db)) throw new Error('Restore database schema mismatch.');
	}

	return {
		name: db.name, schemaVersion: db.verno,
		async write(dataset, signal) {
			checkOpen();
			await db.transaction('rw', stores, async transaction => {
				const cancel = () => transaction.abort();
				signal?.addEventListener('abort', cancel, { once: true });
				try {
					for (const store of stores) {
						signal?.throwIfAborted();
						const table = transaction.table(store);
						if (await table.count()) throw new Error('Restore database must be empty.');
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
		async remove() {
			// Dexie closes on version changes. Never reopen or delete a replacement.
			if (!db.isOpen()) throw new Error('Restore database ownership lost.');
			const blocked = new Promise((_, reject) => {
				db.on('blocked', () => reject(new Error('Restore database deletion blocked by another connection.')));
			});
			try {
				await Promise.race([db.delete(), blocked]);
			} finally {
				db.close();
			}
		},
	};
}
