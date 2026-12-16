import Dexie from 'dexie';

// Dexie's default dynamic open issues deleteDatabase on a missing name.
// Take over the creation event and abort it without queuing that delete.
export async function openExisting(name, dependencies) {
	const db = new Dexie(name, { ...dependencies, allowEmptyDB: true });
	let missing = false;
	db.on('populate', transaction => {
		missing = true;
		transaction.abort();
	});
	try {
		await db.open();
		return db;
	} catch (cause) {
		db.close();
		if (missing && cause.name === 'AbortError') return null;
		throw cause;
	}
}

// A delete may still complete after a blocked notification. Never retry
// against the name alone.
export async function removeOpenDatabase(db) {
	if (!db.isOpen()) throw new Error('Restore database ownership lost.');
	const blocked = new Promise((_, reject) => {
		db.on('blocked', () => reject(new Error('Restore database deletion blocked by another connection.')));
	});
	try {
		await Promise.race([db.delete(), blocked]);
	} finally {
		db.close();
	}
}
