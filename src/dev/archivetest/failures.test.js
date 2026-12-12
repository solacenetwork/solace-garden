import { IDBFactory, IDBKeyRange } from 'fake-indexeddb';
import { expect, it, vi } from 'vitest';
import { createEmptySandbox } from '../../storage/backupSandbox.js';
import { initializeDexieStorage } from '../../storage/dexie/initializeDexieStorage.js';
import { createControlDatabase } from '../../storage/dexie/controlDatabase.js';
import { createSandboxSession } from '../../services/backup/sandbox.js';
import { exportBackup } from '../../services/backup/export.js';
import { simulateFailure } from './failures.js';

it('isolates all failures from verified sandboxes, active records, pointers and preferences', async () => {
	const dependencies = { indexedDB: new IDBFactory(), IDBKeyRange };
	const create = options => createEmptySandbox({ ...options, dependencies });
	const session = createSandboxSession(create);
	const active = await initializeDexieStorage({ dependencies });
	const control = createControlDatabase({ dependencies });
	await control.open();
	const snapshot = await active.backupSnapshotSource.capture();
	const pointers = await control.table('configuration').toArray();
	const storage = { getItem: () => 'true', setItem: vi.fn() };
	vi.stubGlobal('localStorage', storage);
	try {
		const archive = await exportBackup({ snapshot, storage });
		const { handle } = await session.restore(archive.blob);
		const databases = await dependencies.indexedDB.databases();
		const cases = {
			'Malformed ZIP': { code: 'INVALID_ARCHIVE', cleanup: 'No sandbox created' },
			'Invalid record': { code: 'UNKNOWN_GARDEN_TYPE', cleanup: 'No sandbox created' },
			'Quota failure': { code: 'SANDBOX_QUOTA', stage: 'write', rollback: true, cleanup: 'Deleted' },
			'Write failure': { code: 'SANDBOX_RESTORE_FAILED', stage: 'write', rollback: true, cleanup: 'Deleted' },
			'Readback mismatch': { code: 'SANDBOX_MISMATCH', comparison: { differences: [{ store: 'locations', kind: 'missing' }] }, cleanup: 'Deleted' },
			'Cancel during write': { code: 'AbortError', rollback: true, cleanup: 'Deleted' },
		};
		for (const [scenario, expected] of Object.entries(cases)) {
			const result = await simulateFailure(scenario, new AbortController().signal, create);
			expect(result, scenario).toMatchObject({ passed: true, ...expected });
			expect(await dependencies.indexedDB.databases()).toEqual(databases);
			expect((await session.compare(handle)).equal).toBe(true);
			expect(await active.backupSnapshotSource.capture()).toEqual(snapshot);
			expect(await control.table('configuration').toArray()).toEqual(pointers);
			expect(storage.setItem).not.toHaveBeenCalled();
		}
	} finally {
		vi.unstubAllGlobals();
		await session.dispose();
		control.close();
		active.close();
	}
});
