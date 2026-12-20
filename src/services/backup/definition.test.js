import { IDBFactory, IDBKeyRange } from 'fake-indexeddb';
import { expect, it } from 'vitest';
import { createGardenDatabase } from '../../storage/dexie/gardenDatabase.js';
import { BACKUP_DEFINITION } from './definition.js';

it('covers every store in the actual Garden schema exactly once with a canonical member and validator', async () => {
	const database = createGardenDatabase('backup-definition-test', {
		indexedDB: new IDBFactory(),
		IDBKeyRange,
	});
	try {
		await database.open();
		const { payloads, manifestPath } = BACKUP_DEFINITION;
		const datasetMembers = payloads.filter(({ kind }) => kind === 'records');
		expect([...datasetMembers, BACKUP_DEFINITION.manifestRecord].map(({ store }) => store).sort())
			.toEqual(Array.from(database.backendDB().objectStoreNames).sort());

		for (const { store, path, validateRecord } of datasetMembers) {
			expect(path).toBe(`data/${store}.json`);
			expect(typeof validateRecord).toBe('function');
		}
		expect(payloads.filter(({ kind }) => kind !== 'records')).toEqual([
			{ path: 'solace.config.json', kind: 'configuration', validate: expect.any(Function) },
		]);
		expect(manifestPath).toBe('manifest.json');
		const allPaths = [manifestPath, ...payloads.map(({ path }) => path)];
		expect(new Set(allPaths).size).toBe(12);
	} finally {
		await database.delete();
	}
});
