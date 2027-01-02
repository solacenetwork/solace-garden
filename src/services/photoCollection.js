import { validateMediaRecord } from '../storage/mediaValidation.js';

function entry(record, order) {
	validateMediaRecord(record);
	return datedEntry(record, order);
}

function datedEntry(record, order) {
	const capture = order === 'capture' && ['manual', 'exif'].includes(record.photoDateSource);
	const imported = new Date(record.importedAt);
	const date = capture ? record.photoDate : [
		imported.getFullYear(), imported.getMonth() + 1, imported.getDate(),
	].map((n, i) => String(n).padStart(i ? 2 : 4, '0')).join('-');
	const time = capture ? record.photoTime ?? '' : imported.toTimeString().slice(0, 8);
	return { record, date, year: date.slice(0, 4), sortKey: order === 'import' ? record.importedAt : date + time };
}

function newest(a, b) {
	return b.sortKey.localeCompare(a.sortKey) || b.record.importedAt.localeCompare(a.record.importedAt) ||
		a.record.id.localeCompare(b.record.id);
}

export function primaryFirst(items, primaryMapId) {
	const index = primaryMapId ? items.findIndex(item => item.record.id === primaryMapId) : -1;
	if (index <= 0) return items;
	return [items[index], ...items.slice(0, index), ...items.slice(index + 1)];
}

// Gallery receives validated, capture-ordered entries from the live subscription.
export function galleryView(entries, order, year) {
	const ordered = order === 'import'
		? entries.map(({ record }) => datedEntry(record, order)).sort(newest)
		: entries;
	const years = [...new Set(ordered.map(item => item.year))];
	const activeYear = years.includes(year) ? year : '';
	return {
		years, activeYear,
		items: activeYear ? ordered.filter(item => item.year === activeYear) : ordered,
	};
}

export function activePhotoEntries(rows, order = 'capture', kind = 'photo') {
	return Array.from(rows).filter(row => row.status === 'active' && row.kind === kind)
		.map(row => entry(row, order)).sort(newest);
}

// Subscribe before reading so a commit racing the initial snapshot cannot be lost.
export function watchPhotos(run, listeners, notify, kind, { order = 'capture', limit, ids } = {}) {
	const scope = ids === undefined ? null : new Set(ids);
	let items;
	const pending = new Map();
	function changed(record) {
		if (scope && !scope.has(record.id)) return;
		if (!items) {
			pending.set(record.id, record);
			return;
		}
		items = items.filter(item => item.record.id !== record.id);
		if (record.status === 'active' && record.kind === kind) items.push(entry(record, order));
		items.sort(newest);
		notify({ status: 'ready', items: items.slice(0, limit) });
	}
	listeners.add(changed);
	run('read', storage => storage.listPhotos(scope ? [...scope] : undefined)).then(rows => {
		if (!listeners.has(changed)) return;
		const records = new Map(rows.map(row => [row.id, row]));
		for (const [id, record] of pending) records.set(id, record);
		pending.clear();
		items = activePhotoEntries(records.values(), order, kind);
		notify({ status: 'ready', items: items.slice(0, limit) });
	}).catch(error => {
		if (listeners.delete(changed)) notify({ status: error.code === 'MEDIA_UNAVAILABLE' ? 'unavailable' : 'error' });
	});
	return () => listeners.delete(changed);
}
