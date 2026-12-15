// Editors flush on unmount. Their serialized writes can outlive the route.
const saving = new Set();

export async function settleDraftSaves() {
	while (saving.size) {
		const results = await Promise.allSettled([...saving].map(settle => settle()));
		const failure = results.find(result => result.status === 'rejected');
		if (failure) throw failure.reason;
	}
}

export function createDraftAutosave({
	write,
	onStatus,
	delay = 400,
	setTimer = globalThis.setTimeout,
	clearTimer = globalThis.clearTimeout,
}) {
	let timer = null;
	let pendingValue;
	let pendingNeedsRetry = false;
	let generation = 0;
	let writeChain = Promise.resolve();

	function flush() {
		if (timer !== null) {
			clearTimer(timer);
			timer = null;
		}
		if (pendingValue === undefined) {
			unregisterWhenSettled();
			return writeChain;
		}

		const value = pendingValue;
		const writeGeneration = generation;
		pendingValue = undefined;
		if (pendingNeedsRetry) {
			pendingNeedsRetry = false;
			onStatus('saving');
		}
		writeChain = writeChain.catch(() => undefined).then(async () => {
			if (writeGeneration !== generation) {
				return;
			}
			try {
				await write(value);
				if (writeGeneration === generation && pendingValue === undefined) {
					onStatus(value === null ? 'all-saved' : 'draft-saved');
				}
			} catch (error) {
				if (writeGeneration === generation) {
					if (pendingValue === undefined) {
						pendingValue = value;
						pendingNeedsRetry = true;
					}
					onStatus('error', error);
				}
			}
		});
		saving.add(settle);
		unregisterWhenSettled();
		return writeChain;
	}

	// Ordinary flush reports errors through onStatus. Restore also needs a
	// failing result before another pass could retry the same snapshot.
	async function settle() {
		await flush();
		if (pendingNeedsRetry) throw new Error('Draft write still needs retry.');
	}

	function unregisterWhenSettled() {
		const current = writeChain;
		const finished = () => {
			if (current === writeChain && timer === null && !pendingNeedsRetry) saving.delete(settle);
		};
		current.then(finished, finished);
	}

	return Object.freeze({
		schedule(value) {
			generation += 1;
			pendingValue = value;
			pendingNeedsRetry = false;
			onStatus('saving');
			if (timer !== null) {
				clearTimer(timer);
			}
			saving.add(settle);
			timer = setTimer(flush, delay);
		},

		flush,

		async stop() {
			generation += 1;
			pendingValue = undefined;
			pendingNeedsRetry = false;
			if (timer !== null) {
				clearTimer(timer);
				timer = null;
			}
			unregisterWhenSettled();
			await writeChain.catch(() => undefined);
		},
	});
}
