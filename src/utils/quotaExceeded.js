export function quotaExceeded(error, seen = new Set()) {
	if (!error || seen.has(error)) return false;
	seen.add(error);
	return error.name === 'QuotaExceededError' ||
		(Array.isArray(error.failures) && error.failures.some(item => quotaExceeded(item, seen))) ||
		quotaExceeded(error.inner, seen) || quotaExceeded(error.cause, seen);
}
