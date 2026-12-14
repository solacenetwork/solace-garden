import { sha256 } from '@noble/hashes/sha2.js';
import { bytesToHex } from '@noble/hashes/utils.js';
import { recordStores } from './compare.js';

// Canonical JSON for archive values. Never silently omit non-JSON fields
// from a database readback or collapse -0 into 0 (compare uses Object.is).
function canonical(value) {
	if (value === null || typeof value === 'string' || typeof value === 'boolean') return JSON.stringify(value);
	if (Number.isFinite(value)) return Object.is(value, -0) ? '-0' : String(value);
	if (Array.isArray(value) && Object.getPrototypeOf(value) === Array.prototype &&
		Object.keys(value).length === value.length) {
		return '[' + Array.from(value, canonical).join(',') + ']';
	}
	if (value && typeof value === 'object' && Object.getPrototypeOf(value) === Object.prototype) {
		return '{' + Object.keys(value).sort().map(key => JSON.stringify(key) + ':' + canonical(value[key])).join(',') + '}';
	}
	throw new TypeError('Cannot fingerprint non-JSON data.');
}

export function datasetFingerprint(dataset) {
	const hash = sha256.create();
	const encoder = new TextEncoder();
	// Frame each row independently to bound temporary allocations.
	for (const store of recordStores) {
		hash.update(encoder.encode(JSON.stringify(store) + '\n'));
		const rows = [...dataset[store]].sort((a, b) => a.id < b.id ? -1 : a.id > b.id ? 1 : 0);
		for (const row of rows) hash.update(encoder.encode(canonical(row) + '\n'));
	}
	return 'sha256:' + bytesToHex(hash.digest());
}
