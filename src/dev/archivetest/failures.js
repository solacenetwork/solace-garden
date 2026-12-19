import { createCollection } from '../../storage/collection.js';
import { createEmptySandbox } from '../../storage/backupSandbox.js';
import { GARDEN_TYPE_DEFINITIONS } from '../../storage/gardenTypeValidation.js';
import { createLocationsService } from '../../services/locations.js';
import { recordStores } from '../../services/backup/compare.js';
import { exportBackup } from '../../services/backup/export.js';
import { createSandboxSession } from '../../services/backup/sandbox.js';
import { writeBackupZip } from '../../services/backup/zip.js';

export const simulations = {
	'Malformed ZIP': 'INVALID_ARCHIVE',
	'Invalid record': 'UNKNOWN_GARDEN_TYPE',
	'Quota failure': 'SANDBOX_QUOTA',
	'Write failure': 'SANDBOX_RESTORE_FAILED',
	'Readback mismatch': 'SANDBOX_MISMATCH',
	'Cancel during write': 'AbortError',
};

async function syntheticArchive(scenario, signal) {
	if (scenario === 'Malformed ZIP') return new Blob(['broken ZIP']);
	const dataset = Object.fromEntries(recordStores.map(store => [store, []]));
	dataset.collection.push(createCollection());
	dataset.locations.push(createLocationsService({ ensureSystemDefault: record => record }).ensureDefault());
	dataset.gardenTypes = GARDEN_TYPE_DEFINITIONS;
	const { blob } = await exportBackup({
		snapshot: { dataset }, storage: { getItem: () => 'false' }, signal,
		writeZip(members, options) {
			if (scenario === 'Invalid record') {
				// Equal-length substitution keeps manifest sizes valid. ZIP computes a fresh CRC.
				const types = members.find(member => member.path === 'data/gardenTypes.json');
				types.bytes = new TextEncoder().encode(new TextDecoder().decode(types.bytes).replace('"in-ground"', '"bad-type!"'));
			}
			return writeBackupZip(members, options);
		},
	});
	return blob;
}

export async function simulateFailure(scenario, signal, create = createEmptySandbox) {
	const file = await syntheticArchive(scenario, signal);
	const cancellation = new AbortController();
	const attempt = AbortSignal.any([signal, cancellation.signal]);
	let created = false;
	let injected = false;
	let rollback;
	const session = createSandboxSession(async options => {
		const db = await create(options);
		created = true;
		if (scenario === 'Readback mismatch') {
			return { ...db, async read() {
				const rows = await db.read();
				rows.locations.pop();
				injected = true;
				return rows;
			} };
		}
		return { ...db, async write(dataset, transactionSignal) {
			// The adapter requests Garden Types inside the transaction after adding Locations.
			try {
				await db.write({ ...dataset, get gardenTypes() {
					injected = true;
					if (scenario === 'Quota failure') throw new DOMException('Simulated quota', 'QuotaExceededError');
					if (scenario === 'Cancel during write') cancellation.abort();
					if (scenario === 'Write failure') return [...dataset.gardenTypes, dataset.gardenTypes[0]];
					return dataset.gardenTypes;
				} }, transactionSignal);
			} catch (error) {
				const rows = await db.read();
				rollback = recordStores.every(store => rows[store].length === 0);
				throw error;
			}
		} };
	});
	try {
		await session.restore(file, { signal: attempt });
		return { passed: false, message: 'Unexpected restoration success.' };
	} catch (error) {
		if (error.code === 'SANDBOX_CLEANUP_FAILED' || signal.aborted) throw error;
		const issue = error.report?.errors[0];
		const code = issue?.code ?? (error === cancellation.signal.reason ? 'AbortError' : error.code);
		const validation = scenario === 'Malformed ZIP' || scenario === 'Invalid record';
		const expectedStage = validation ? !created && error.code === 'INVALID_SANDBOX_BACKUP'
			: injected && (scenario === 'Readback mismatch' ? error.comparison?.differenceCount === 1
				: rollback && (error.stage === 'write' || cancellation.signal.aborted));
		return {
			passed: Boolean(expectedStage && code === simulations[scenario]),
			expected: simulations[scenario], code, message: error.message, issue, stage: error.stage,
			rollback, comparison: error.comparison, cleanup: created ? 'Deleted' : 'No sandbox created',
		};
	} finally {
		await session.dispose();
	}
}
