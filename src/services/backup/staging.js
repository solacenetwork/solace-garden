import { quotaExceeded } from '../../utils/quotaExceeded.js';
import { datasetFingerprint } from './fingerprint.js';
import { compareDatasets } from './compare.js';
import { validateBackupDataset } from './datasetValidation.js';
import { validateForRestore } from './validator.js';

function failure(code, message, details = {}) {
	return Object.assign(new Error(message), { code, ...details });
}

async function preflight(payloadBytes, multiplier, estimate) {
	const requiredBytes = Math.ceil(payloadBytes * multiplier);
	if (!Number.isFinite(multiplier) || multiplier <= 0 || !Number.isSafeInteger(requiredBytes)) {
		throw new RangeError('Invalid staging storage multiplier.');
	}
	let capacity;
	try {
		capacity = await estimate();
	} catch {
		// Storage estimates can be denied even when IndexedDB works.
	}
	const { quota, usage } = capacity ?? {};
	if (![quota, usage].every(value => Number.isFinite(value) && value >= 0)) {
		return { status: 'unavailable', payloadBytes, requiredBytes, availableBytes: null };
	}
	const availableBytes = Math.max(0, quota - usage);
	return { status: availableBytes >= requiredBytes ? 'sufficient' : 'insufficient',
		payloadBytes, requiredBytes, availableBytes };
}

// Keep the parsed records private across confirmation. Neither changing
// the selected file nor editing a diagnostic report changes what is staged.
export async function planRestore(file, {
	signal, onProgress, estimate = () => globalThis.navigator?.storage?.estimate(), multiplier = 2,
} = {}) {
	signal?.throwIfAborted();
	const { report, dataset } = await validateForRestore(file, { signal });
	signal?.throwIfAborted();
	if (!report.valid) throw failure('INVALID_BACKUP', 'Backup failed fresh validation.', { report });
	onProgress?.('estimate');
	const storage = await preflight(report.statistics.payloadBytes, multiplier, estimate);
	signal?.throwIfAborted();
	const warnings = [...report.warnings];
	if (storage.status === 'unavailable') {
		warnings.push({ code: 'ESTIMATE_UNAVAILABLE', message: 'Available storage could not be estimated.' });
	}
	const welcome = report.configuration.preferences.showWelcomeAtStartup;
	const fingerprint = datasetFingerprint(dataset);
	return { report, storage, warnings, stage, collection: { ...dataset.collection[0] } };

	async function stage(adapter, signal) {
		try {
			const { marker, comparison } = await adapter.stage(signal, fingerprint, async database => {
				signal?.throwIfAborted();
				onProgress?.('write');
				await database.write(dataset, signal);
				signal?.throwIfAborted();
				onProgress?.('verify');
				const restored = await database.read();
				signal?.throwIfAborted();
				const validation = validateBackupDataset(restored);
				const comparison = compareDatasets(dataset, restored);
				if (!validation.valid || !comparison.equal) {
					throw failure('STAGING_MISMATCH', 'Staging readback failed verification.', { validation, comparison });
				}
				return comparison;
			}, welcome);
			return { status: 'verified', marker, comparison, storage, warnings };
		} catch (cause) {
			if (cause.code === 'STAGING_CLEANUP_FAILED') throw cause;
			signal?.throwIfAborted();
			if (quotaExceeded(cause)) throw failure('STAGING_QUOTA', 'Insufficient storage for restore.', { cause });
			throw cause;
		}
	}
}

export function createStagingService(adapter, { estimate, multiplier } = {}) {
	async function prepare(file, { signal, continueIfInsufficient = false, onProgress } = {}) {
		const { storage, warnings, stage } = await planRestore(file, { signal, onProgress, estimate, multiplier });
		if (storage.status === 'insufficient' && continueIfInsufficient !== true) {
			return { status: 'confirmation-required', storage, warnings };
		}
		return stage(adapter, signal);
	}

	return Object.freeze({ prepare, inspect: adapter.inspect, discard: adapter.discard, release: adapter.release });
}
