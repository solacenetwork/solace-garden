// Serialize session admission and lock conversion. No new session can slip
// between relinquishing our shared lock and acquiring exclusive access.
const gate = 'solace-garden-admission';
const sessions = 'solace-garden-sessions';

export function applicationAccess(locks) {
	let release, held;
	let closed = false;

	async function join() {
		if (!locks || closed) return;
		await new Promise((resolve, reject) => {
			held = locks.request(sessions, { mode: 'shared' }, () => new Promise(done => {
				release = done;
				resolve();
			}));
			held.catch(reject);
		});
	}

	async function exclusive(action) {
		if (!locks) throw new Error('Web Locks required for restoration.');
		// A stolen lock rejects the request while its callback may still run.
		let active = true;
		function requireExclusive() {
			if (!active || closed) throw new Error('Exclusive Garden access lost.');
		}
		try {
			return await locks.request(sessions, { ifAvailable: true }, lock => {
				if (!lock) throw new Error('Close other Garden instances before restoring.');
				return action(requireExclusive);
			});
		} finally {
			active = false;
		}
	}

	return {
		start(action) {
			if (!locks) return action();
			return locks.request(gate, async () => {
				await join();
				return action();
			});
		},
		// Startup already holds the admission gate.
		async recover(action) {
			release?.();
			release = undefined;
			await held;
			try {
				return await exclusive(action);
			} finally {
				await join();
			}
		},
		activate(action, onLost) {
			if (!locks || closed) throw new Error('Exclusive Garden access unavailable.');
			return locks.request(gate, async () => {
				try {
					return await this.recover(requireAccess => withStagingLock(locks, () => action(requireAccess)));
				} catch (error) {
					if (!release) onLost();
					throw error;
				}
			});
		},
		close() {
			closed = true;
			release?.();
		},
	};
}

export function withStagingLock(locks, action) {
	return locks ? locks.request('solace-garden-staging', action) : action();
}
