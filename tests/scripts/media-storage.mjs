// Runs in the page. Storage-state JSON cannot represent IndexedDB Blobs.
export async function mediaStorage({ plan, apply, simulation }) {
	const { origin, control, garden, images, next, binaries } = plan;
	if (location.origin !== origin) throw new Error('Unexpected media restoration origin.');

	function same(a, b) {
		if (a === b) return true;
		return a && b && typeof a === 'object' && typeof b === 'object' &&
			Array.isArray(a) === Array.isArray(b) && Object.keys(a).length === Object.keys(b).length &&
			Object.keys(a).every(key => Object.hasOwn(b, key) && same(a[key], b[key]));
	}

	// Compare the live preconditions inside each write transaction. Never
	// provision a missing database or upgrade an unexpected schema.
	async function inspect(db, expected, write) {
		const connection = await new Promise((resolve, reject) => {
			const request = indexedDB.open(db.name);
			request.onupgradeneeded = () => request.transaction.abort();
			request.onerror = () => reject(request.error);
			request.onsuccess = () => resolve(request.result);
		});
		try {
			if (connection.version !== db.version) throw new Error(`Unexpected database version for ${db.name}.`);
			return await new Promise((resolve, reject) => {
				const names = Object.keys(expected);
				const tx = connection.transaction(names, write ? 'readwrite' : 'readonly');
				let remaining = names.length;
				let stored;
				tx.onabort = () => reject(tx.error ?? new Error(`Aborted transaction in ${db.name}.`));
				tx.oncomplete = () => resolve(stored);
				for (const name of names) {
					const request = tx.objectStore(name).getAll();
					request.onsuccess = () => {
						try {
							const key = name === 'collectionRegistry' ? 'collectionId' : 'id';
							const rows = new Map(expected[name].map(row => [row[key], row]));
							if (request.result.length !== rows.size) throw new Error(`Unexpected ${name} count in ${db.name}.`);
							for (const row of request.result) {
								const { displayBlob, thumbBlob, ...fields } = row;
								if (!same(name === 'mediaData' ? fields : row, rows.get(row[key]))) {
									throw new Error(`Unexpected ${name} record ${row[key]}.`);
								}
							}
							if (name === 'mediaData') stored = request.result;
							if (--remaining === 0) write?.(tx, stored);
						} catch (error) {
							reject(error);
							tx.abort();
						}
					};
				}
			});
		} finally { connection.close(); }
	}

	function webp(encoded) {
		const raw = atob(encoded);
		const bytes = new Uint8Array(raw.length);
		for (let i = 0; i < raw.length; i++) bytes[i] = raw.charCodeAt(i);
		return new Blob([bytes], { type: 'image/webp' });
	}

	await inspect(control, control.rows);
	const populated = { ...images.rows, mediaData: binaries.map(item => item.fields) };
	if (apply && !simulation) {
		await inspect(garden, garden.rows);
		const pairs = [];
		for (const { fields, display, thumbnail } of binaries) {
			const displayBlob = webp(display);
			const thumbBlob = webp(thumbnail);
			for (const blob of [displayBlob, thumbBlob]) {
				try { (await createImageBitmap(blob)).close(); }
				catch { throw new Error(`Cannot decode WebP for photo ${fields.id}.`); }
			}
			pairs.push({ ...fields, displayBlob, thumbBlob });
		}
		await inspect(control, control.rows);
		await inspect(images, images.rows, tx => {
			for (const pair of pairs) tx.objectStore('mediaData').add(pair);
		});
		try {
			await inspect(garden, garden.rows, tx => {
				for (const name of ['tags', 'media', 'gardenMedia']) {
					for (const row of next[name]) tx.objectStore(name).add(row);
				}
				for (const name of ['gardens', 'drafts']) {
					next[name].forEach((row, index) => {
						if (!same(row, garden.rows[name][index])) tx.objectStore(name).put(row);
					});
				}
			});
		} catch (error) {
			// Separate databases cannot share a transaction. Undo only our inserts.
			await inspect(images, populated, tx => {
				for (const pair of pairs) tx.objectStore('mediaData').delete(pair.id);
			});
			throw error;
		}
		return;
	}

	await inspect(garden, next);
	if (simulation && apply) {
		await inspect(images, populated, (tx, rows) => {
			const target = rows.find(row => row.id === simulation.id);
			if (!(target?.displayBlob instanceof Blob) || !(target.thumbBlob instanceof Blob)) {
				throw new Error('Expected a complete Sunflowers cover before simulation.');
			}
			for (const key of simulation.fields) delete target[key];
			tx.objectStore('mediaData').put(target);
		});
	}
	const stored = await inspect(images, populated);
	const byId = new Map(stored.map(row => [row.id, row]));
	for (const { fields, display, thumbnail } of binaries) {
		for (const [key, encoded] of [['displayBlob', display], ['thumbBlob', thumbnail]]) {
			const row = byId.get(fields.id);
			if (fields.id === simulation?.id && simulation.fields.includes(key)) {
				if (Object.hasOwn(row, key)) throw new Error(`Expected missing ${key} for ${fields.id}.`);
				continue;
			}
			const blob = row[key];
			if (!(blob instanceof Blob) || blob.type !== 'image/webp') throw new Error(`Invalid ${key} for ${fields.id}.`);
			const bytes = new Uint8Array(await blob.arrayBuffer());
			const original = atob(encoded);
			if (bytes.length !== original.length || bytes.some((byte, i) => byte !== original.charCodeAt(i))) {
				throw new Error(`Persisted ${key} differs for ${fields.id}.`);
			}
		}
	}
}
