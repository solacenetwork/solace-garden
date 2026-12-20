import { settleDraftSaves } from '../draftAutosave.js';

// A single attempt owns its verified marker until disposal or handoff to startup.
export async function restoreBackup(file, {
	staging, session, signal, onProgress, ask, beginActivation, onAbandoned,
}) {
	let prepared = await staging.prepare(file, { signal, onProgress });
	if (prepared.status === 'confirmation-required') {
		await ask('quota', prepared.storage);
		signal.throwIfAborted();
		onProgress('validate');
		prepared = await staging.prepare(file, { signal, onProgress, continueIfInsufficient: true });
	}
	const outcome = await activatePrepared(prepared, staging, session, async () => {
		signal.throwIfAborted();
		if (await ask('confirm', prepared.storage) !== true) throw new DOMException('Restore cancelled.', 'AbortError');
		signal.throwIfAborted();
		onProgress('save');
		try {
			await settleDraftSaves();
		} catch (cause) {
			throw Object.assign(new Error('Could not save pending drafts.', { cause }), { code: 'DRAFT_SAVE_FAILED' });
		}
		signal.throwIfAborted();
		beginActivation();
	}, onAbandoned);
	return outcome.restart;
}

export async function activatePrepared(prepared, staging, session, beforeActivation, onAbandoned) {
	if (prepared.status !== 'verified' || !prepared.marker) throw new Error('Unverified backup');
	const { marker } = prepared;
	let restart = false;
	try {
		await beforeActivation();
		try {
			const result = await session.activateRestore(marker, { authorized: true });
			restart = result.status === 'restart-required';
		} catch (error) {
			restart = error.restartRequired === true;
			return { restart, error };
		}
		return { restart };
	} finally {
		if (restart) {
			staging.release(marker);
		} else {
			try {
				const outcome = await staging.discard(marker);
				if (outcome.status === 'pending') throw new Error('Cleanup pending');
				if (outcome.status === 'abandoned') onAbandoned?.();
			} catch (cause) {
				staging.release(marker);
				throw Object.assign(new Error('Cleanup failed', { cause }), { code: 'STAGING_CLEANUP_FAILED', marker });
			}
		}
	}
}
