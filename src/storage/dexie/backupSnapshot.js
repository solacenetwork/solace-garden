import { BACKUP_DEFINITION } from '../../services/backup/definition.js';
import { validateBackupDataset } from '../../services/backup/datasetValidation.js';
import { StorageError } from '../errors.js';
import { validateGardenSchema } from './gardenDatabase.js';

const stores = BACKUP_DEFINITION.payloads.filter(({ kind }) => kind === 'records').map(({ store }) => store);

// The ready storage session owns this handle. Never open, initialize or close it here.
export function createBackupSnapshotSource(database) {
	return Object.freeze({
		async capture({ signal } = {}) {
			signal?.throwIfAborted();
			try {
				if (!database?.isOpen() || !validateGardenSchema(database)) {
					throw new Error('An open, initialized Garden database with the supported schema is required.');
				}
				const dataset = await database.transaction('r', stores, async () => {
					const arrays = await Promise.all(stores.map((store) => database.table(store).toArray()));
					return Object.fromEntries(stores.map((store, index) => [store, arrays[index]]));
				});
				signal?.throwIfAborted();
				const initializationErrors = validateBackupDataset(dataset).errors.filter(({ code }) =>
					code === 'MISSING_DEFAULT_LOCATION' || code === 'INCOMPLETE_GARDEN_TYPE_CATALOG');
				if (initializationErrors.length) throw new Error('Source system records are missing; initialize storage before exporting.');
				return { dataset, source: { databaseName: database.name, schemaVersion: database.verno } };
			} catch (cause) {
				signal?.throwIfAborted();
				throw new StorageError('backup snapshot', cause);
			}
		},
	});
}
