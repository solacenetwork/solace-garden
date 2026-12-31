export const performanceEnabled = import.meta.env.DEV && import.meta.env.VITE_DEV_PERFORMANCE === '1';

let active;

// Only the mounted page collects requests. Each completion retains its original
// cohort, even if another page starts measuring before storage responds.
export function startRetrievals(report) {
	const ids = new Set();
	let requests = 0;
	let pending = 0;
	let peak = 0;
	let duration = 0;
	let frozen = false;
	let cancelled = false;

	function publish() {
		report({
			requests, unique: ids.size, peak, pending,
			average: pending || !requests ? null : duration / requests,
		});
	}

	function begin(id) {
		const start = performance.now();
		ids.add(id);
		requests++;
		peak = Math.max(peak, ++pending);
		return () => {
			if (cancelled) return;
			duration += performance.now() - start;
			pending--;
			if (frozen && !pending) publish();
		};
	}

	active = begin;
	return {
		freeze() {
			if (cancelled || frozen) return;
			if (active === begin) active = null;
			frozen = true;
			publish();
		},
		cancel() {
			if (active === begin) active = null;
			cancelled = true;
		},
	};
}

export function trackRetrieval(read) {
	return id => {
		if (!active) return read(id);
		const finish = active(id);
		try {
			const result = read(id);
			// Observe settlement without replacing the service promise or awaiting decode.
			result.then(finish, finish);
			return result;
		} catch (error) {
			finish();
			throw error;
		}
	};
}
