import { validateCollectionRecord } from '../collection.js';
import { withMediaAccess } from './applicationAccess.js';
import { CONTROL_DATABASE_NAME } from './constants.js';
import { validateConfiguration, validateControlSchema } from './controlDatabase.js';
import { openWithTimeout } from './databaseLifecycle.js';
import { validateGardenSchema } from './gardenDatabase.js';
import { activeMedia, matchesMediaIdentity, openVerifiedMedia } from './mediaDatabase.js';

// Bypass initialization, provisioning and recovery even on a fresh origin.
export function readMediaFixture(filenames, dependencies) {
	const locks = dependencies?.locks ?? globalThis.navigator?.locks;
	return withMediaAccess(locks, 'scan', async requireAccess => {
		const control = await openWithTimeout(CONTROL_DATABASE_NAME, dependencies);
		let garden, images;
		try {
			if (!control || !validateControlSchema(control)) throw new Error('No verified Garden installation.');
			const config = await control.table('configuration').get('main');
			if (!validateConfiguration(config) || config.recoveryState !== null) throw new Error('Garden is unavailable.');
			garden = await openWithTimeout(config.activeDatabase, dependencies);
			if (!garden || !validateGardenSchema(garden)) throw new Error('Invalid Garden database.');

			const stores = ['collection', 'media', 'gardens', 'drafts', 'gardenMedia', 'tags'];
			const [collections, media, gardens, drafts, gardenMedia, tags] = await garden.transaction('r', stores,
				() => Promise.all(stores.map(name => garden.table(name).toArray())));
			if (collections.length !== 1) throw new Error('Expected one collection.');
			const [collection] = collections;
			validateCollectionRecord(collection);
			const { collectionId } = collection;

			async function verifyOwner() {
				const owner = await activeMedia(control, config, collectionId, dependencies);
				const current = await control.table('configuration').get('main');
				requireAccess();
				if (!owner || current?.recoveryState !== null || current.activeDatabase !== garden.name ||
					current.activeMediaDatabase !== owner.name || !garden.isOpen()) {
					throw new Error('Cannot verify active Media ownership.');
				}
				return owner;
			}

			const owner = await verifyOwner();
			images = await openVerifiedMedia(owner.name, collectionId, dependencies);
			if (!images) throw new Error('Invalid Media database.');
			const ids = media.filter(row => filenames.has(row.originalFilename)).map(row => row.id);
			const [pairs, binaryIds] = await images.transaction('r', images.tables, async () => {
				const identity = await images.table('identity').get('main');
				if (!matchesMediaIdentity(identity, owner.name, collectionId) || identity.createdAt !== owner.createdAt) {
					throw new Error('Media identity changed.');
				}
				const data = images.table('mediaData');
				return Promise.all([data.bulkGet(ids), data.toCollection().primaryKeys()]);
			});
			if ((await verifyOwner()).createdAt !== owner.createdAt) throw new Error('Media ownership changed.');
			const metadataIds = new Set(media.map(row => row.id));
			return {
				collection, media, gardens, drafts, gardenMedia, tags,
				pairs: new Map(ids.map((id, i) => [id, pairs[i]])),
				unmatched: binaryIds.filter(id => !metadataIds.has(id)),
			};
		} finally {
			images?.close();
			garden?.close();
			control?.close();
		}
	});
}
