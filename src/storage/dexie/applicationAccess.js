// Serialize session admission and lock conversion. No new session can slip
// between relinquishing our shared lock and acquiring exclusive access.
const gate = 'solace-garden-admission';
const sessions = 'solace-garden-sessions';
const staging = 'solace-garden-staging';
const imports = 'solace-garden-media-import';
const publication = 'solace-garden-media-publication';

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
	return locks ? locks.request(staging, action) : action();
}

// Keep a separate session lease even if the caller closes its own connection.
// Use the same lock order as activation. Never queue stale photo work behind a restore.
export async function withMediaAccess(locks, mode, action) {
	if (!locks) {
		if (mode === 'read' || mode === 'scan') return action(() => {});
		throw Object.assign(new Error('Web Locks required for photo changes.'), { code: 'MEDIA_LOCKS_REQUIRED' });
	}
	let active = true;
	function check() {
		if (!active) throw new Error('Media access lost.');
	}
	function requireLock(lock) {
		if (!lock) throw Object.assign(new Error('Another operation is in progress.'), { code: 'MEDIA_BUSY' });
		check();
	}
	function acquire(name, mode, work) {
		return locks.request(name, { mode, ifAvailable: true }, lock => {
			requireLock(lock);
			return work();
		});
	}
	function access() {
		if (mode === 'batch') return acquire(imports, 'exclusive', () => action(check));
		if (mode === 'scan') return acquire(publication, 'shared', () => action(check));
		return action(check);
	}
	try {
		// Standalone writes and restore staging require exclusive staging access.
		// A batch shares staging with readers but excludes all other batches.
		return await acquire(sessions, 'shared', () =>
			acquire(staging, mode === 'write' ? 'exclusive' : 'shared', access));
	} finally {
		active = false;
	}
}

// Let an existing reconciliation finish before publishing a pair and metadata.
// No transaction is open while waiting. New scans fail fast during publication.
export function withMediaPublication(locks, action) {
	return locks.request(publication, action);
}
