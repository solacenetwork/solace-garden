import Dexie from 'dexie';
import { compareDatasets } from '../../services/backup/compare.js';
import { validateBackupDataset } from '../../services/backup/datasetValidation.js';
import { GARDEN_TYPE_DEFINITIONS } from '../gardenTypeValidation.js';
import { DEFAULT_LOCATION_ID } from '../locationValidation.js';
import { MEDIA_DATABASE_PREFIX } from './constants.js';
import { discoverDatabaseNames } from './gardenDatabase.js';
import {
	collectionMismatch, createMediaIdentity, matchesMediaIdentity, openVerifiedMedia, provision, uniqueOwner,
} from './mediaDatabase.js';

// Provenance is necessary but never sufficient. Compare every persisted field,
// including both timestamps and the absence of extra catalog properties.
export function requirePristineGarden(dataset, config) {
	const initial = config.initialInstallation;
	if (!initial || initial.gardenDatabase !== config.activeDatabase ||
		initial.mediaDatabase !== config.activeMediaDatabase || !initial.mediaDatabase ||
		config.pendingPreferences || !validateBackupDataset(dataset).valid) throw collectionMismatch();
	const expected = {
		collection: [{ id: 'main', collectionId: initial.collectionId, collectionName: 'My Garden' }],
		locations: [{
			id: DEFAULT_LOCATION_ID, name: 'Default', hardinessZone: null, isSystemDefault: true,
			createdAt: initial.locationCreatedAt, updatedAt: initial.locationCreatedAt,
		}],
		gardenTypes: GARDEN_TYPE_DEFINITIONS,
		notes: [], listItems: [], gardens: [], gardenTemplates: [], drafts: [], media: [], gardenMedia: [], tags: [],
	};
	if (!compareDatasets(expected, dataset).equal) throw collectionMismatch();
}

export function requirePristineRegistry(config, rows, incomingId) {
	const initial = config.initialInstallation;
	const prior = rows.find(row => row.collectionId === incomingId);
	if (!uniqueOwner(rows, initial.collectionId, config.activeDatabase, config.activeMediaDatabase) ||
		rows.length !== (prior ? 2 : 1) || (prior && (prior.gardenDatabase !== null ||
			!matchesMediaIdentity(initial.incoming, prior.mediaDatabase, incomingId)))) throw collectionMismatch();
	return prior;
}

export async function requireEmptyMedia(media, initial) {
	if (!media?.isOpen() || media.name !== initial.mediaDatabase) throw collectionMismatch();
	const identities = await media.table('identity').limit(2).toArray();
	if (identities.length !== 1 || !matchesMediaIdentity(identities[0], media.name, initial.collectionId) ||
		identities[0].createdAt !== initial.mediaCreatedAt || await media.table('mediaData').count()) throw collectionMismatch();
}

// Keep the reservation on the original installation across a crash before
// activation. Only a retry for this collection may verify the reserved pair.
export async function prepareIncomingMedia(control, config, incomingId, dependencies, requireAccess) {
	const initial = config.initialInstallation;
	const identity = initial.incoming ?? createMediaIdentity(incomingId);
	const name = MEDIA_DATABASE_PREFIX + identity.databaseId;
	if (!matchesMediaIdentity(identity, name, incomingId) || name === initial.mediaDatabase ||
		config.recoveryState.databaseName.endsWith(identity.databaseId)) throw collectionMismatch();
	const names = await discoverDatabaseNames(dependencies);
	if (names.some(candidate => candidate.startsWith(MEDIA_DATABASE_PREFIX) &&
		candidate !== initial.mediaDatabase && !(initial.incoming && candidate === name))) throw collectionMismatch();

	const table = control.table('configuration');
	const registry = control.table('collectionRegistry');
	async function locked(action) {
		await control.transaction('rw', table, registry, async () => {
			const current = await table.get('main');
			const rows = await registry.toArray();
			if (JSON.stringify(current) !== JSON.stringify(config) || await table.count() !== 1) throw collectionMismatch();
			const prior = requirePristineRegistry(current, rows, incomingId);
			requireAccess();
			await action(prior);
		});
	}
	if (!initial.incoming) {
		await locked(async () => {
			initial.incoming = identity;
			await table.put(config);
		});
	}
	if (!names.includes(name)) {
		await locked(async prior => {
			if (prior) throw collectionMismatch();
			await Dexie.waitFor(provision(identity, dependencies, Dexie.currentTransaction));
		});
	}
	const media = await openVerifiedMedia(name, incomingId, dependencies, identity);
	if (!media) throw collectionMismatch();
	return media;
}

// Both registrations and the main pointers change in the same transaction.
// The inactive side retains its Media claim even after a rollback.
export async function switchFreshOwnership(registry, rows, current, next, media, installation) {
	const activating = next.recoveryState?.type === 'activating';
	const state = activating ? next.recoveryState : current.recoveryState;
	const { collectionId, sourceCollectionId, previousMediaDatabase, incomingMediaDatabase } = state;
	if (!sourceCollectionId || sourceCollectionId === collectionId || previousMediaDatabase === incomingMediaDatabase) {
		throw collectionMismatch();
	}
	if (activating) {
		if (JSON.stringify(current.initialInstallation) !== JSON.stringify(installation) ||
			!media?.isOpen() || media.name !== incomingMediaDatabase ||
			installation.collectionId !== sourceCollectionId || installation.mediaDatabase !== previousMediaDatabase ||
			!matchesMediaIdentity(installation.incoming, media.name, collectionId)) throw collectionMismatch();
		requirePristineRegistry(current, rows, collectionId);
		await registry.update(sourceCollectionId, { gardenDatabase: null });
		await registry.put({ collectionId, gardenDatabase: next.activeDatabase, mediaDatabase: media.name });
		next.activeMediaDatabase = media.name;
	} else {
		requireFreshPair(current, rows);
		await registry.update(collectionId, { gardenDatabase: null });
		await registry.update(sourceCollectionId, { gardenDatabase: next.activeDatabase });
		next.activeMediaDatabase = media?.isOpen() && media.name === previousMediaDatabase ? media.name : null;
	}
}

export function requireFreshPair(config, rows) {
	const { collectionId, sourceCollectionId, previousMediaDatabase, incomingMediaDatabase } = config.recoveryState;
	const source = rows.find(row => row.collectionId === sourceCollectionId);
	if (config.recoveryState.type === 'activating') {
		const initial = config.initialInstallation;
		if (!initial || initial.collectionId !== sourceCollectionId || initial.gardenDatabase !== config.previousDatabase ||
			initial.mediaDatabase !== previousMediaDatabase ||
			!matchesMediaIdentity(initial.incoming, incomingMediaDatabase, collectionId)) throw collectionMismatch();
	}
	if (rows.length !== 2 || source?.gardenDatabase !== null || source.mediaDatabase !== previousMediaDatabase ||
		config.activeMediaDatabase !== incomingMediaDatabase ||
		!uniqueOwner(rows, collectionId, config.activeDatabase, incomingMediaDatabase)) throw collectionMismatch();
}
