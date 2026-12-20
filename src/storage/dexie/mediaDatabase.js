import Dexie from 'dexie';
import { createUUID } from '../../utils/uuid.js';
import { isInitialConfiguration, validateConfiguration } from './controlDatabase.js';
import { openWithTimeout } from './databaseLifecycle.js';
import { UUID_PATTERN } from './databaseNames.js';
import { discoverDatabaseNames } from './gardenDatabase.js';
import { MEDIA_DATABASE_PREFIX as prefix, MEDIA_DATABASE_VERSION } from './constants.js';

export function createMediaIdentity(collectionId) {
	return { id: 'main', databaseId: createUUID(), collectionId, createdAt: new Date().toISOString() };
}

export function collectionMismatch() {
	return Object.assign(new Error('A different collection requires Media Manager review.'), {
		code: 'COLLECTION_MISMATCH',
	});
}

export function requireSameCollection(source, incoming) {
	if (source !== incoming) throw collectionMismatch();
}

export function matchesMediaIdentity(identity, name, collectionId) {
	return identity?.id === 'main' && Object.keys(identity).length === 4 && identity.collectionId === collectionId &&
		typeof identity.databaseId === 'string' && UUID_PATTERN.test(identity.databaseId) &&
		name === prefix + identity.databaseId && identity.databaseId !== collectionId &&
		typeof identity.createdAt === 'string' && Number.isFinite(Date.parse(identity.createdAt)) &&
		new Date(identity.createdAt).toISOString() === identity.createdAt;
}

export async function openVerifiedMedia(name, collectionId, dependencies, reservation) {
	let db;
	try {
		if (typeof name !== 'string' || !name.startsWith(prefix) || !UUID_PATTERN.test(name.slice(prefix.length))) return null;
		db = await openWithTimeout(name, dependencies);
		if (!db) return null;
		const native = db.backendDB();
		if (native.version !== MEDIA_DATABASE_VERSION * 10 || native.objectStoreNames.length !== 2) return null;
		const stores = ['identity', 'mediaData'];
		const tx = native.transaction(stores);
		for (const store of stores) {
			const table = tx.objectStore(store);
			if (table.keyPath !== 'id' || table.autoIncrement || table.indexNames.length) return null;
		}
		const rows = await db.table('identity').limit(2).toArray();
		if (reservation && await db.table('mediaData').count()) return null;
		if (rows.length !== 1 || !matchesMediaIdentity(rows[0], name, collectionId) ||
			(reservation && rows[0].createdAt !== reservation.createdAt)) return null;
		const verified = db;
		db = null;
		return verified;
	} catch {
		return null;
	} finally {
		db?.close();
	}
}

// Create schema and identity in one transaction. Never upgrade a collision.
export function provision(identity, dependencies, transaction) {
	return new Promise((resolve, reject) => {
		const factory = dependencies?.indexedDB ?? Dexie.dependencies.indexedDB;
		const request = factory.open(prefix + identity.databaseId, MEDIA_DATABASE_VERSION * 10);
		request.onupgradeneeded = event => {
			if (!transaction.active || event.oldVersion) return request.transaction.abort();
			request.result.createObjectStore('mediaData', { keyPath: 'id' });
			request.result.createObjectStore('identity', { keyPath: 'id' }).add(identity);
		};
		request.onerror = () => reject(request.error);
		request.onsuccess = () => {
			request.result.close();
			resolve();
		};
	});
}

export function uniqueOwner(rows, collectionId, gardenDatabase, mediaDatabase) {
	const owner = rows.find(row => row.collectionId === collectionId);
	return typeof mediaDatabase === 'string' && !gardenDatabase.endsWith(mediaDatabase.slice(-36)) &&
		owner && owner.gardenDatabase === gardenDatabase && owner.mediaDatabase === mediaDatabase &&
		!rows.some(row => row !== owner && (row.gardenDatabase === gardenDatabase ||
			(mediaDatabase && row.mediaDatabase === mediaDatabase)));
}

export async function activeMedia(control, config, collectionId, dependencies) {
	const name = config.activeMediaDatabase;
	if (!name) return null;
	const db = await openVerifiedMedia(name, collectionId, dependencies);
	if (!db) return null;
	try {
		const identity = await db.table('identity').get('main');
		if (!matchesMediaIdentity(identity, name, collectionId)) return null;
		return await control.transaction('r', control.tables, async () => {
			const configs = await control.table('configuration').limit(2).toArray();
			if (configs.length !== 1 || !validateConfiguration(configs[0])) return null;
			const [current] = configs;
			const rows = await control.table('collectionRegistry').toArray();
			return db.isOpen() && current.activeDatabase === config.activeDatabase &&
				current.activeMediaDatabase === name && uniqueOwner(rows, collectionId, config.activeDatabase, name)
				? { name, createdAt: identity.createdAt } : null;
		});
	} catch {
		return null;
	} finally {
		db.close();
	}
}

export async function finishInitialization(control, garden, collectionId, dependencies, access, locationCreatedAt) {
	const table = control.table('configuration');
	const registry = control.table('collectionRegistry');
	async function locked(action) {
		return control.transaction('rw', table, registry, async () => {
			const current = await table.get('main');
			const rows = await registry.toArray();
			access.requireAccess?.();
			if (!garden.isOpen() || await table.count() !== 1 || !validateConfiguration(current) || current.activeDatabase !== garden.name) {
				throw new Error('Fresh installation changed.');
			}
			if (!isInitialConfiguration(current)) {
				if (access.freshName || current.recoveryState) throw new Error('Initialization ownership lost.');
				return current;
			}
			return action(current, rows);
		});
	}

	// All starters share one durable reservation, including without Web Locks.
	const initial = await locked(async (current, rows) => {
		if (current.recoveryState.skipMedia || current.recoveryState.media || current.activeMediaDatabase !== null ||
			rows.some(row => row.collectionId === collectionId || row.gardenDatabase === garden.name)) return current;
		current.recoveryState.media = createMediaIdentity(collectionId);
		await table.put(current);
		return current;
	});
	if (!isInitialConfiguration(initial)) return initial;
	const reservation = initial.recoveryState.media;
	const prior = await registry.get(collectionId);
	const name = reservation ? prefix + reservation.databaseId : prior?.mediaDatabase;
	let db;
	try {
		if (!prior && !initial.recoveryState.skipMedia && initial.activeMediaDatabase === null && reservation &&
			matchesMediaIdentity(reservation, name, collectionId) && !garden.name.endsWith(reservation.databaseId)) {
			const names = await discoverDatabaseNames(dependencies);
			// Serialize the actual creation request with publication. An older
			// starter must never recreate a name another tab already registered.
			const permitted = await locked(async (current, rows) => {
				if (JSON.stringify(current) !== JSON.stringify(initial) ||
					rows.some(row => row.mediaDatabase === name || row.collectionId === collectionId)) return false;
				const registered = new Set(rows.map(row => row.mediaDatabase));
				if (names.some(candidate => candidate.startsWith(prefix) && candidate !== name &&
					!registered.has(candidate))) return false;
				if (!names.includes(name)) {
					await Dexie.waitFor(provision(reservation, dependencies, Dexie.currentTransaction));
				}
				return true;
			});
			if (permitted === true) db = await openVerifiedMedia(name, collectionId, dependencies, reservation);
		} else if (!reservation && prior?.gardenDatabase === null && initial.recoveryState.collection?.collectionId === collectionId) {
			db = await openVerifiedMedia(name, collectionId, dependencies);
		}
	} catch {
		// Discovery, quota or creation failure leaves Garden usable on its own.
	}
	try {
		return await locked(async (current, rows) => {
			if (JSON.stringify(current) !== JSON.stringify(initial)) throw new Error('Initialization changed.');
			const existing = rows.find(row => row.collectionId === collectionId);
			const free = !rows.some(row => row.gardenDatabase === garden.name ||
				(name && row !== existing && row.mediaDatabase === name));
			const reuse = prior && existing && !reservation && existing.gardenDatabase === null &&
				existing.mediaDatabase === name && current.recoveryState.collection?.collectionId === collectionId;
			if (free && current.activeMediaDatabase === null && (reuse || (!prior && !existing))) {
				const mediaDatabase = db?.isOpen() && !garden.name.endsWith(name.slice(-36)) ? name : null;
				if (reuse) await registry.update(collectionId, { gardenDatabase: garden.name });
				else await registry.add({ collectionId, gardenDatabase: garden.name, mediaDatabase });
				current.activeMediaDatabase = mediaDatabase;
				if (mediaDatabase && reservation && current.recoveryState.automaticCollection?.collectionId === collectionId) {
					current.initialInstallation = {
						gardenDatabase: garden.name, mediaDatabase, collectionId,
						locationCreatedAt, mediaCreatedAt: reservation.createdAt,
					};
				}
			}
			current.recoveryState = null;
			access.requireAccess?.();
			await table.put(current);
			return current;
		});
	} finally {
		db?.close();
	}
}
