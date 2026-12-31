export function loadDatabase(factory, database) {
	return new Promise((resolve, reject) => {
		const request = factory.open(database.name, database.version);
		request.onupgradeneeded = () => {
			for (const store of database.stores) {
				const table = request.result.createObjectStore(store.name, {
					keyPath: store.keyPath, autoIncrement: store.autoIncrement,
				});
				for (const index of store.indexes) {
					table.createIndex(index.name, index.keyPathArray ?? index.keyPath, index);
				}
				for (const row of store.records) table.add(row.value);
			}
		};
		request.onerror = () => reject(request.error);
		request.onsuccess = () => {
			request.result.close();
			resolve();
		};
	});
}
