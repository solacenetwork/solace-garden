// Editors flush on unmount. Their serialized writes can outlive the route.
const saving = new Set();

export async function settleDraftSaves() {
	while (saving.size) await Promise.all([...saving].map(flush => flush()));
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
		saving.add(flush);
		unregisterWhenSettled();
		return writeChain;
	}

	function unregisterWhenSettled() {
		const current = writeChain;
		const finished = () => {
			if (current === writeChain && timer === null) saving.delete(flush);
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
			saving.add(flush);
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
