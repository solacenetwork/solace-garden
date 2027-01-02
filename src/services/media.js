import { referenceFields } from './mediaReference.js';
import { performanceEnabled, trackRetrieval } from '../dev/thumbnailRetrievals.js';
import { activePhotoEntries, watchPhotos } from './photoCollection.js';
import { prepareCapture } from './photoProcessing.js';
import { createUUID } from '../utils/uuid.js';
import { importPhotos } from './photoImport.js';
import { checkCapacity, pairBytes, photoUsage, setPhotoLimit } from './photoStorage.js';
import { operations } from './operations.js';
import { ValidationError } from '../storage/errors.js';
import {
	hashDisplayBlob, validateGardenMediaRecord, validateMediaDataIdentity, validateMediaDataRecord,
	validateMediaRecord, validateWebP,
} from '../storage/mediaValidation.js';
import { validateRecordId, validateUtcTimestamp } from '../storage/validation.js';

export function reclassificationBlockers(id, gardens, linked) {
	const blockers = [];
	for (const garden of gardens) {
		const reasons = [];
		if (garden.thumbnailMediaId === id) reasons.push('replace-cover');
		if (garden.primaryMapId === id) reasons.push('replace-primary-map');
		if (linked.has(garden.id) || reasons.length) {
			if (garden.status === 'archived') reasons.push('unarchive');
			else if (garden.isClosed) reasons.push('unlock');
		}
		if (reasons.length) blockers.push({ id: garden.id, name: garden.name, subtitle: garden.subtitle, reasons });
	}
	return blockers;
}

function conflict() {
	return new ValidationError('MEDIA_CONFLICT', 'The photo ID or association already belongs to different data.');
}

// Prepared metadata and links are flat records except for the ordered tag IDs.
function equalRecord(a, b) {
	return Object.keys(a).length === Object.keys(b).length && Object.keys(a).every(key =>
		Object.hasOwn(b, key) && (key === 'tagIds'
			? a.tagIds.length === b.tagIds.length && a.tagIds.every((id, i) => id === b.tagIds[i])
			: a[key] === b[key]));
}

export function validatePrepared({ metadata, pair, associations }, collectionId) {
	validateMediaRecord(metadata);
	if (metadata.status !== 'active') throw conflict();
	validateMediaDataRecord(pair, { collectionId, mediaId: metadata.id });
	if (metadata.photoDate !== pair.photoDate || metadata.importedAt !== pair.importedAt ||
		(metadata.originalFilename != null && metadata.originalFilename !== pair.originalFilename)) throw conflict();
	if (!Array.isArray(associations)) throw new ValidationError('INVALID_ASSOCIATIONS', 'Expected Garden associations.');
	const ids = new Set(), gardens = new Set();
	for (const link of associations) {
		validateGardenMediaRecord(link);
		if (link.mediaId !== metadata.id || ids.has(link.id) || gardens.has(link.gardenId)) throw conflict();
		ids.add(link.id);
		gardens.add(link.gardenId);
	}
}

async function verifyDisplay(metadata, pair) {
	if (await hashDisplayBlob(pair.displayBlob) !== metadata.contentHash) {
		throw new ValidationError('MEDIA_HASH_MISMATCH', 'Display image does not match the photo metadata.');
	}
}

export async function verifyPair(metadata, pair, collectionId) {
	validateMediaDataRecord(pair, { collectionId, mediaId: metadata.id });
	await verifyDisplay(metadata, pair);
}

function imageReadStatus(id, metadata, pair, collectionId, kind = 'photo') {
	if (!metadata) return 'missing';
	validateMediaRecord(metadata);
	if (metadata.kind !== kind) return 'missing';
	if (metadata.id !== id) throw conflict();
	if (metadata.status === 'deleted') return 'deleted';
	if (!pair) return 'missing';
	validateMediaDataIdentity(pair, { collectionId, mediaId: id });
	return 'available';
}

function thumbnail(id, metadata, pair, collectionId, kind) {
	const status = imageReadStatus(id, metadata, pair, collectionId, kind);
	if (status !== 'available') return { status };
	if (pair.thumbBlob == null) return { status: 'missing' };
	validateWebP(pair.thumbBlob, 'thumbBlob');
	return { status, blob: pair.thumbBlob };
}

export async function requireIdenticalPair(existing, pair) {
	validateMediaDataRecord(existing, { collectionId: pair.collectionId, mediaId: pair.id });
	for (const field of ['photoDate', 'importedAt', 'originalFilename']) {
		if (existing[field] !== pair[field]) throw conflict();
	}
	for (const field of ['displayBlob', 'thumbBlob']) {
		if (existing[field].size !== pair[field].size) throw conflict();
		const a = new Uint8Array(await existing[field].arrayBuffer());
		const b = new Uint8Array(await pair[field].arrayBuffer());
		if (!a.every((byte, i) => byte === b[i])) throw conflict();
	}
}

// A completed retry is a no-op. Never recreate links removed after a save.
export function checkExistingPhoto({ metadata, associations }, existing, links, occupied) {
	if (!existing) {
		if (links.length || occupied.some(Boolean)) throw conflict();
		return false;
	}
	validateMediaRecord(existing);
	if (existing.status === 'deleted') throw new ValidationError('MEDIA_DELETED', 'Photo was permanently deleted.');
	if (!equalRecord(metadata, existing) || links.length !== associations.length ||
		associations.some((link, i) => !occupied[i] || !equalRecord(link, occupied[i]))) throw conflict();
	return true;
}

export function requireTombstone(current, expected) {
	validateMediaRecord(current);
	if (current.status !== 'deleted' || !equalRecord(expected, current)) throw conflict();
}

async function classify(id, metadata, pair, collectionId) {
	try {
		if (metadata) validateMediaRecord(metadata);
		if (!pair) return metadata?.status === 'deleted' ? 'deleted' : 'missing';
		if (!metadata) {
			validateMediaDataRecord(pair, { collectionId, mediaId: id });
			return 'unassociated';
		}
		await verifyPair(metadata, pair, collectionId);
		return metadata.status === 'deleted' ? 'deleted-residual' : 'available';
	} catch {
		return 'invalid';
	}
}

async function trackWrite(type, work) {
	const operation = operations.start(type, { phase: 'validating' });
	try {
		const result = await work(operation);
		operation.complete();
		return result;
	} catch (cause) {
		const incomplete = cause?.code === 'MEDIA_SAVE_INCOMPLETE' || cause?.code === 'MEDIA_DELETE_INCOMPLETE';
		operation.fail(incomplete ? 'incomplete' : undefined);
		throw cause;
	}
}

async function savePhoto(storage, input, operation, batch) {
	const id = input.metadata.id;
	function checkpoint() {
		if (batch && operation.cancellationRequested) throw Object.assign(new Error('Cancelled'), { code: 'IMPORT_CANCELLED' });
	}
	checkpoint();
	const complete = await storage.checkSave(input);
	if (!batch) operation.update({ phase: 'saving-pair' });
	const bytes = pairBytes(input.pair);
	let projected;
	async function beforeAdd() {
		projected = await checkCapacity(storage, bytes, batch ?? {});
		checkpoint();
	}
	const added = await storage.ensurePair(input.pair, { complete, fresh: Boolean(batch), beforeAdd });
	// The binary transaction is durable even if the Garden commit fails.
	if (added && batch) {
		batch.usage = projected;
		if (batch.free != null) batch.free -= bytes;
	}
	if (complete) return { status: 'unchanged', id };
	try {
		if (!batch) operation.update({ phase: 'saving-metadata' });
		await storage.commitPhoto(input);
		return { status: added ? 'saved' : 'resumed', id };
	} catch (cause) {
		throw Object.assign(new Error('The binary pair was retained. Garden records could not be committed.', { cause }),
			{ code: 'MEDIA_SAVE_INCOMPLETE', id, bytesAdded: added ? bytes : 0 });
	}
}

export function createMediaService(run, collectionId, now = () => new Date().toISOString(), randomUUID = createUUID) {
	const listeners = new Set();
	function publish(record, reclassified = false) {
		for (const listener of listeners) {
			// A failed view must never change the outcome of a durable write.
			try { listener(structuredClone(record), reclassified); } catch (error) { console.error(error); }
		}
	}
	async function save(storage, input, operation, batch) {
		const result = await savePhoto(storage, input, operation, batch);
		if (result.status !== 'unchanged') publish(input.metadata);
		return result;
	}

	function importBatch(files, prepare, onStart, kind = 'photo') {
		return importPhotos(files, {
			run, collectionId, now, randomUUID, onStart, kind,
			matches: async (record, pair) => await classify(record.id, record, pair, collectionId) === 'available',
			save(storage, input, batch, operation) {
				validatePrepared(input, collectionId);
				return save(storage, input, operation, batch);
			},
		}, prepare);
	}

	async function classification(id, kind, commit) {
		validateRecordId(id);
		if (!['photo', 'map'].includes(kind)) throw new ValidationError('INVALID_MEDIA_KIND', 'Choose photo or map.');
		const result = await run(commit ? 'write' : 'read', storage => storage.classification(id, kind, commit, now));
		if (commit && result.allowed) publish(result.record, true);
		return result;
	}

	function getDisplay(id, kind) {
		validateRecordId(id);
		return run('read', async storage => {
			const { metadata, pair } = await storage.readPhoto(id, kind);
			try {
				if (imageReadStatus(id, metadata, pair, collectionId, kind) !== 'available' || pair.displayBlob == null) return null;
				await verifyDisplay(metadata, pair);
				return pair.displayBlob;
			} catch {
				return null;
			}
		});
	}

	function readThumbnail(id, kind, grid) {
		validateRecordId(id);
		return run('read', async storage => {
			const { metadata, pair } = await storage.readPhoto(id, kind);
			try {
				const result = thumbnail(id, metadata, pair, collectionId, kind);
				return grid ? result.blob ?? null : result;
			} catch (error) {
				if (grid) throw error;
				return { status: 'invalid' };
			}
		});
	}

	function referenceRecovery(type, id, action, expectedId, replacementId) {
		referenceFields(type);
		validateRecordId(id);
		if (action !== 'check') validateRecordId(expectedId, 'mediaId');
		if (action === 'replace') validateRecordId(replacementId, 'replacementId');
		return run(action === 'check' ? 'read' : 'write', storage =>
			storage.referenceRecovery(type, id, action, expectedId, replacementId, now));
	}

	const service = {
		// A kind change can bring an existing link into a previously empty Garden scope.
		onReclassification(notify) {
			const listener = (record, changed) => { if (changed) notify(record); };
			listeners.add(listener);
			return () => listeners.delete(listener);
		},
		checkReferenceRecovery: (type, id) => referenceRecovery(type, id, 'check'),
		restoreReference: (type, id, mediaId) => referenceRecovery(type, id, 'restore', mediaId),
		replaceReference: (type, id, mediaId, replacementId) =>
			referenceRecovery(type, id, 'replace', mediaId, replacementId),
		dismissReference: (type, id, mediaId) => referenceRecovery(type, id, 'dismiss', mediaId),
		checkReclassification: (id, kind) => classification(id, kind, false),
		reclassify: (id, kind) => classification(id, kind, true),
		importMaps: (files, { onStart } = {}) => importBatch(files, undefined, onStart, 'map'),
		watchMaps: (notify, options) => watchPhotos(run, listeners, notify, 'map', options),
		listMapEntries(ids) {
			const selected = ids === undefined ? undefined : [...new Set(ids)];
			selected?.forEach(id => validateRecordId(id));
			return run('read', async storage => activePhotoEntries(await storage.listPhotos(selected), 'capture', 'map'));
		},
		photoUsage(ids, kind = 'photo') {
			ids?.forEach(id => validateRecordId(id));
			return run('read', async storage => {
				// Total capacity includes both kinds and residual pairs. Selections stay within one category.
				const selected = ids && (await storage.listPhotos(ids)).filter(row => row.kind === kind).map(row => row.id);
				return photoUsage(await storage.photoBytes(selected));
			});
		},
		setPhotoLimit: limitMB => run('write', storage => setPhotoLimit(storage, limitMB)),
		watchPhotos: (notify, options) => watchPhotos(run, listeners, notify, 'photo', options),
		listPhotoEntries(ids) {
			const selected = [...new Set(ids)];
			selected.forEach(id => validateRecordId(id));
			return run('read', async storage => activePhotoEntries(await storage.listPhotos(selected)));
		},
		getPhotoDetails(ids, kind = 'photo') {
			const selected = [...new Set(ids)];
			selected.forEach(id => validateRecordId(id));
			return run('read', async storage => {
				let bytes = 0;
				for (const id of selected) {
					const { metadata, pair } = await storage.readPhoto(id, kind);
					const available = imageReadStatus(id, metadata, pair, collectionId, kind) === 'available';
					const complete = available && pair.displayBlob != null && pair.thumbBlob != null;
					if (complete) {
						validateWebP(pair.displayBlob, 'displayBlob');
						validateWebP(pair.thumbBlob, 'thumbBlob');
						bytes += pairBytes(pair);
					}
					if (selected.length === 1) {
						const gardens = metadata?.kind && metadata.kind !== kind ? [] : await storage.linkedGardens(id);
						if (!available || pair.displayBlob == null) return { bytes: null, gardens };
						await verifyDisplay(metadata, pair);
						return { bytes: complete ? bytes : null, preview: pair.displayBlob, gardens };
					}
					if (!complete) return { bytes: null };
				}
				return { bytes };
			});
		},
		getPhotoDisplay: id => getDisplay(id, 'photo'),
		getMapDisplay: id => getDisplay(id, 'map'),
		getGridThumbnail: id => readThumbnail(id, 'photo', true),
		getThumbnail: id => readThumbnail(id, 'photo', false),
		getMapGridThumbnail: id => readThumbnail(id, 'map', true),
		getMapThumbnail: id => readThumbnail(id, 'map', false),
		importPhotos: (files, { onStart } = {}) => importBatch(files, undefined, onStart),
		importCapture(photo, { onStart } = {}) {
			return importBatch([{ ...photo, name: `Camera-${photo.capturedAt}.webp` }], prepareCapture, onStart);
		},
		async savePrepared({ metadata, pair, associations = [] }) {
			return trackWrite('media-save', async operation => {
				// Keep caller edits across asynchronous checks out of the committed records.
				const input = structuredClone({ metadata, pair, associations });
				validatePrepared(input, collectionId);
				await verifyPair(input.metadata, input.pair, collectionId);
				return run('write', storage => save(storage, input, operation));
			});
		},

		async deletePermanently(id, { authorized } = {}) {
			return trackWrite('media-delete', async operation => {
				if (authorized !== true) throw new ValidationError('MEDIA_AUTHORIZATION_REQUIRED', 'Explicit photo deletion authorization required.');
				validateRecordId(id);
				return run('write', async storage => {
					const deletedAt = now();
					validateUtcTimestamp(deletedAt, 'deletedAt');
					operation.update({ phase: 'marking-deleted' });
					const tombstone = await storage.markDeleted(id, deletedAt);
					publish(tombstone);
					try {
						operation.update({ phase: 'removing-pair' });
						await storage.removePair(tombstone);
						return { status: 'deleted', id, deletedAt: tombstone.deletedAt };
					} catch (cause) {
						throw Object.assign(new Error('The tombstone was saved. Binary removal could not be confirmed.', { cause }),
							{ code: 'MEDIA_DELETE_INCOMPLETE', id });
					}
				});
			});
		},

		async reconcile() {
			const operation = operations.start('media-reconcile', { phase: 'checking-storage', cancellable: true });
			const cancelled = Symbol('cancelled');
			function checkpoint() {
				if (operation.cancellationRequested) throw cancelled;
			}
			try {
				const items = [];
				await run('scan', async storage => {
					checkpoint();
					await storage.scan(total => {
						checkpoint();
						operation.update({ phase: 'checking-photos', completed: 0, total });
					}, async (id, metadata, pair) => {
						checkpoint();
						items.push({ id, status: await classify(id, metadata, pair, collectionId) });
						operation.update({ completed: items.length });
						checkpoint();
					});
				});
				checkpoint();
				operation.complete();
				return { status: 'ready', items };
			} catch (cause) {
				if (cause === cancelled) {
					operation.cancelled();
					return { status: 'cancelled' };
				}
				operation.fail(cause?.code === 'MEDIA_BUSY' ? 'busy' : 'unavailable');
				return { status: 'unavailable', reason: cause?.code ?? 'MEDIA_UNAVAILABLE' };
			}
		},
	};
	if (import.meta.env.DEV && performanceEnabled) {
		for (const method of ['getThumbnail', 'getGridThumbnail', 'getMapThumbnail', 'getMapGridThumbnail']) {
			service[method] = trackRetrieval(service[method]);
		}
	}
	return Object.freeze(service);
}
