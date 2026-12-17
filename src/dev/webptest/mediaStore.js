import Dexie from 'dexie';

export const databaseName = 'solace-media-benchmark';

export function createMediaStore() {
	const db = new Dexie(databaseName);
	db.version(1).stores({ photos: '++id', display: '', thumbnail: '' });
	const { photos, display, thumbnail } = db;
	const update = action => db.transaction('rw', photos, display, thumbnail, action);

	return {
		list: () => photos.reverse().toArray(),
		read: (id, variant) => (variant === 'thumbnail' ? thumbnail : display).get(id),
		save: (metadata, pair) => update(async () => {
			const id = await photos.add({ ...metadata });
			await display.add(pair.display, id);
			await thumbnail.add(pair.thumbnail, id);
			return id;
		}),
		remove: id => update(async () => {
			await photos.delete(id);
			await display.delete(id);
			await thumbnail.delete(id);
		}),
		clear: () => update(async () => {
			await photos.clear();
			await display.clear();
			await thumbnail.clear();
		}),
		close: () => db.close(),
	};
}
