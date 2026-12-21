import { computed, signal } from '@preact/signals';

const finished = new Set(['cancelled', 'completed', 'failed']);
const safeErrors = new Set(['incomplete', 'unavailable', 'busy']);
const active = ['running', 'awaiting-review'];

// Type and phase are application-defined labels. Never copy arbitrary payload
// properties, exception messages or feature results into an operation.
function label(value) {
	if (typeof value !== 'string' || !/^[a-z][a-z0-9-]{0,63}$/.test(value)) {
		throw new TypeError('Expected an operation label.');
	}
	return value;
}

function progress(completed, total) {
	for (const units of [completed, total]) {
		if (units !== null && (!Number.isSafeInteger(units) || units < 0)) throw new RangeError('Invalid operation units.');
	}
	if (total !== null && completed > total) throw new RangeError('Operation exceeds total.');
	return { completed, total };
}

export function createOperationService() {
	const records = signal(Object.freeze([]));
	let sequence = 0;

	function find(id) {
		return records.peek().find(item => item.id === id);
	}

	function change(id, allowed, update) {
		const current = find(id);
		if (!current || !allowed.includes(current.status)) return false;
		const patch = update(current);
		if (!patch) return false;
		const next = Object.freeze({ ...current, ...patch });
		records.value = Object.freeze(records.peek().map(item => item === current ? next : item));
		return true;
	}

	function start(type, { phase = 'starting', cancellable = false } = {}) {
		const id = ++sequence;
		const initial = Object.freeze({
			id, type: label(type), phase: label(phase), status: 'running',
			completed: null, total: null, cancellable: cancellable === true,
			startedAt: new Date().toISOString(), error: null,
		});
		records.value = Object.freeze([...records.peek(), initial]);

		// Only the initiating feature gets these methods. IDs are never reused.
		function finish(status, allowed, error = null) {
			return change(id, allowed, () => ({ status, cancellable: false, error }));
		}
		return Object.freeze({
			id,
			get cancellationRequested() { return find(id)?.status === 'cancelling'; },
			update(patch) {
				return change(id, ['running'], current => {
					const { phase = current.phase, completed = current.completed, total = current.total,
						cancellable = current.cancellable } = patch;
					if (phase === current.phase && current.completed !== null &&
						(completed === null || completed < current.completed)) return false;
					return { phase: label(phase), ...progress(completed, total), cancellable: cancellable === true };
				});
			},
			awaitReview: () => change(id, ['running'], () => ({ status: 'awaiting-review' })),
			resume: () => change(id, ['awaiting-review'], () => ({ status: 'running' })),
			// A non-interruptible commit may finish after cancellation was requested.
			cancelled: completed => change(id, ['cancelling'], current => {
				if (completed === undefined) completed = current.completed;
				if (current.completed !== null && (completed === null || completed < current.completed)) return false;
				return { status: 'cancelled', ...progress(completed, current.total) };
			}),
			complete: () => finish('completed', ['running']),
			fail: reason => finish('failed', [...active, 'cancelling'], safeErrors.has(reason) ? reason : 'operation-failed'),
		});
	}

	return Object.freeze({
		state: computed(() => records.value),
		start,
		requestCancellation(id) {
			if (!find(id)?.cancellable) return false;
			return change(id, active, () => ({ status: 'cancelling', cancellable: false }));
		},
		remove(id) {
			if (!finished.has(find(id)?.status)) return false;
			records.value = Object.freeze(records.peek().filter(item => item.id !== id));
			return true;
		},
	});
}

export const operations = createOperationService();
