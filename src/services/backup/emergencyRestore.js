import { activatePrepared } from './restore.js';
import { planRestore } from './staging.js';

// No live application session or draft queue exists on this path. Storage
// lends us the fresh session only for the duration of exclusive recovery.
export async function resetAndRestore(file, { signal, ask, onProgress } = {}, reset) {
	let phase = 'before-reset';
	try {
		signal?.throwIfAborted();
		onProgress?.('validate');
		const { report, storage, warnings, stage, collection } = await planRestore(file, { signal, onProgress });
		async function confirm(kind, details) {
			signal?.throwIfAborted();
			const accepted = await ask?.(kind, details);
			signal?.throwIfAborted();
			return accepted === true;
		}
		if (storage.status === 'insufficient' && !await confirm('quota', storage)) return { status: 'cancelled' };
		if (!await confirm('reset-and-restore', { report, storage, warnings })) return { status: 'cancelled' };
		onProgress?.('storage-check');
		const result = await reset({
			collection,
			signal,
			beginReset() {
				phase = 'during-reset';
				onProgress?.('reset');
			},
			async restore(session, adapter, requireAccess) {
				phase = 'after-reset';
				const prepared = await stage(adapter);
				const outcome = await activatePrepared(prepared, adapter, session, () => {
					requireAccess();
					onProgress?.('activate');
				});
				if (outcome.error) throw outcome.error;
				if (!outcome.restart) throw new Error('Activation did not complete.');
			},
		});
		return { ...result, storage, warnings };
	} catch (cause) {
		if (phase === 'before-reset' && signal?.aborted) return { status: 'cancelled' };
		throw Object.assign(new Error('Reset and Restore could not finish.', { cause }), {
			code: typeof cause?.code === 'string' ? cause.code : 'EMERGENCY_RESTORE_FAILED',
			phase, restartRequired: phase !== 'before-reset',
			report: cause?.report, diagnostics: cause?.diagnostics,
		});
	}
}
