import { BACKUP_DEFINITION } from './definition.js';

export const recordStores = Object.freeze(BACKUP_DEFINITION.payloads.filter(member => member.store).map(member => member.store));

// Compare JSON values by property name and arrays by position. Report paths
// without copying private record values into diagnostics.
function compareFields(expected, actual, path, changed) {
	if (Object.is(expected, actual)) return;
	if (!expected || !actual || typeof expected !== 'object' || typeof actual !== 'object' ||
		Array.isArray(expected) !== Array.isArray(actual) || Object.getPrototypeOf(expected) !== Object.getPrototypeOf(actual)) {
		changed(path);
		return;
	}
	for (const key of new Set([...Object.keys(expected), ...Object.keys(actual)])) {
		const field = Array.isArray(expected) ? `${path}[${key}]` : path ? `${path}.${key}` : key;
		if (!Object.hasOwn(expected, key) || !Object.hasOwn(actual, key)) changed(field);
		else compareFields(expected[key], actual[key], field, changed);
	}
}

export function compareDatasets(expected, actual) {
	const counts = {};
	const differences = [];
	let differenceCount = 0;
	function add(store, recordId, kind, field) {
		differenceCount++;
		if (differences.length < 100) differences.push({ store, recordId, kind, field });
	}
	for (const store of recordStores) {
		counts[store] = actual[store].length;
		const remaining = new Map(actual[store].map(record => [record.id, record]));
		for (const record of expected[store]) {
			const id = record.id;
			if (!remaining.has(id)) add(store, id, 'missing');
			else compareFields(record, remaining.get(id), '', field => add(store, id, 'changed', field));
			remaining.delete(id);
		}
		for (const id of remaining.keys()) add(store, id, 'extra');
	}
	return { equal: differenceCount === 0, counts, differenceCount, differences };
}
