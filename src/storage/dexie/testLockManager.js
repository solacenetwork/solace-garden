// Isolate the lock namespace along with the IndexedDB factory.
export function lockManager() {
	const held = new Map();
	return {
		async request(name, options, callback) {
			if (!callback) return this.request(name, {}, options);
			const owners = held.get(name) ?? new Set();
			held.set(name, owners);
			const lock = { name, mode: options.mode ?? 'exclusive' };
			if (owners.size && (lock.mode === 'exclusive' || [...owners].some(owner => owner.mode === 'exclusive'))) {
				if (options.ifAvailable) return callback(null);
				throw new Error('Unexpected lock contention');
			}
			owners.add(lock);
			try {
				return await callback(lock);
			} finally {
				owners.delete(lock);
			}
		},
	};
}
