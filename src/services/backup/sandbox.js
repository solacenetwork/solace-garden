import { compareDatasets } from './compare.js';
import { validateForRestore } from './validator.js';

function failure(code, message, details = {}) {
	return Object.assign(new Error(message, { cause: details.cause }), { code, ...details });
}

async function discard(database) {
	try {
		await database.remove();
	} catch (cause) {
		throw failure('SANDBOX_CLEANUP_FAILED', 'Sandbox deletion could not be confirmed. Residual data may remain.',
			{ databaseName: database.name, cause });
	}
}

// Only the exact handle issued by this session can access its private
// connection and validation baseline. No lookup or recovery by database name.
export function createSandboxSession(createEmpty) {
	const owned = new Map();
	let disposed = false;

	function requireOwned(handle) {
		if (!owned.has(handle)) throw failure('SANDBOX_NOT_OWNED', 'This session does not own that sandbox.');
		return owned.get(handle);
	}

	async function restore(file, { signal, snapshot } = {}) {
		function checkActive() {
			signal?.throwIfAborted();
			if (disposed) throw failure('SANDBOX_SESSION_CLOSED', 'Sandbox session is closed.');
		}
		checkActive();
		const { report, dataset } = await validateForRestore(file, { signal });
		checkActive();
		if (!report.valid) throw failure('INVALID_SANDBOX_BACKUP', 'Backup failed fresh validation.', { report });

		let database;
		let stage = 'create';
		try {
			database = await createEmpty({ signal });
			checkActive();
			stage = 'write';
			await database.write(dataset, signal);
			checkActive();
			stage = 'readback';
			const restored = await database.read();
			checkActive();
			const comparison = compareDatasets(dataset, restored);
			if (!comparison.equal) throw failure('SANDBOX_MISMATCH', 'Readback differs from the validated archive.', { comparison });
			const sourceComparison = snapshot ? compareDatasets(snapshot.dataset, restored) : undefined;
			checkActive();
			const handle = Object.freeze({ databaseName: database.name, schemaVersion: database.schemaVersion });
			owned.set(handle, { database, dataset });
			return { handle, comparison, sourceComparison, warnings: report.warnings };
		} catch (cause) {
			if (database) {
				try {
					await discard(database);
				} catch (cleanup) {
					cleanup.stage = stage;
					cleanup.originalError = cause;
					throw cleanup;
				}
			}
			signal?.throwIfAborted();
			if (cause.code === 'SANDBOX_MISMATCH' || cause.code === 'SANDBOX_SESSION_CLOSED') throw cause;
			const quota = cause.name === 'QuotaExceededError' || cause.failures?.some(error => error.name === 'QuotaExceededError');
			throw failure(quota ? 'SANDBOX_QUOTA' : 'SANDBOX_RESTORE_FAILED',
				quota ? 'Insufficient storage for the sandbox.' : `Sandbox ${stage} failed.`, { stage, cause });
		}
	}

	async function remove(handle) {
		const { database } = requireOwned(handle);
		owned.delete(handle);
		await discard(database);
	}

	return Object.freeze({
		restore, remove,
		async compare(handle, { signal } = {}) {
			signal?.throwIfAborted();
			const { database, dataset } = requireOwned(handle);
			const restored = await database.read();
			signal?.throwIfAborted();
			requireOwned(handle);
			return compareDatasets(dataset, restored);
		},
		async inspect(handle, store, offset = 0, { signal } = {}) {
			signal?.throwIfAborted();
			const page = await requireOwned(handle).database.inspect(store, offset);
			signal?.throwIfAborted();
			requireOwned(handle);
			return page;
		},
		async dispose() {
			disposed = true;
			await Promise.all([...owned.keys()].map(remove));
		},
	});
}
