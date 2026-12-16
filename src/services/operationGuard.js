import { signal } from '@preact/signals';

// One owner per running Garden instance. A pending reload keeps its owner.
export function createOperationGuard() {
	const owner = signal(null);

	function acquire(kind) {
		if (owner.peek()) return null;
		const token = { kind };
		owner.value = token;
		return () => {
			if (owner.peek() === token) owner.value = null;
		};
	}

	return {
		get backupActive() { return owner.value?.kind === 'backup'; },
		get updating() { return owner.value?.kind === 'update'; },
		beginBackup: () => acquire('backup'),
		beginUpdate: () => acquire('update'),
	};
}

export const operationGuard = createOperationGuard();
