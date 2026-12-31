import { watchPhotos } from './photoCollection.js';
import { prepareCapture } from './photoProcessing.js';
import { createUUID } from '../utils/uuid.js';
import { importPhotos } from './photoImport.js';
import { checkCapacity, pairBytes, photoUsage, setPhotoLimit } from './photoStorage.js';
import { operations } from './operations.js';
import { ValidationError } from '../storage/errors.js';
import {
	hashDisplayBlob, validateGardenMediaRecord, validateMediaDataRecord, validateMediaRecord,
} from '../storage/mediaValidation.js';
import { validateRecordId, validateUtcTimestamp } from '../storage/validation.js';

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

export async function verifyPair(metadata, pair, collectionId) {
	validateMediaDataRecord(pair, { collectionId, mediaId: metadata.id });
	if (await hashDisplayBlob(pair.displayBlob) !== metadata.contentHash) {
		throw new ValidationError('MEDIA_HASH_MISMATCH', 'Display image does not match the photo metadata.');
	}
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
	function publish(record) {
		for (const listener of listeners) {
			// A failed view must never change the outcome of a durable write.
			try { listener(structuredClone(record)); } catch (error) { console.error(error); }
		}
	}
	async function save(storage, input, operation, batch) {
		const result = await savePhoto(storage, input, operation, batch);
		if (result.status !== 'unchanged') publish(input.metadata);
		return result;
	}

	function importBatch(files, prepare, onStart) {
		return importPhotos(files, {
			run, collectionId, now, randomUUID, onStart,
			matches: async (record, pair) => await classify(record.id, record, pair, collectionId) === 'available',
			save(storage, input, batch, operation) {
				validatePrepared(input, collectionId);
				return save(storage, input, operation, batch);
			},
		}, prepare);
	}

	return Object.freeze({
		photoUsage(ids) {
			ids?.forEach(id => validateRecordId(id));
			return run('read', async storage => photoUsage(await storage.photoBytes(ids)));
		},
		setPhotoLimit: limitMB => run('write', storage => setPhotoLimit(storage, limitMB)),
		watchPhotos: (notify, options) => watchPhotos(run, listeners, notify, options),
		getPhotoDetails(ids) {
			const selected = [...new Set(ids)];
			selected.forEach(id => validateRecordId(id));
			return run('read', async storage => {
				let bytes = 0;
				for (const id of selected) {
					const { metadata, pair } = await storage.readPhoto(id);
					if (!pair || metadata?.status !== 'active') {
						if (selected.length === 1) return { bytes: null, gardens: await storage.linkedGardens(id) };
						return { bytes: null };
					}
					validateMediaRecord(metadata);
					validateMediaDataRecord(pair, { collectionId, mediaId: id });
					bytes += pairBytes(pair);
					if (selected.length === 1) {
						await verifyPair(metadata, pair, collectionId);
						return { bytes, preview: pair.displayBlob, gardens: await storage.linkedGardens(id) };
					}
				}
				return { bytes };
			});
		},
		getPhotoDisplay(id) {
			validateRecordId(id);
			return run('read', async storage => {
				const { metadata, pair } = await storage.readPhoto(id);
				return await classify(id, metadata, pair, collectionId) === 'available' ? pair.displayBlob : null;
			});
		},
		getGridThumbnail(id) {
			validateRecordId(id);
			return run('read', async storage => {
				const { metadata, pair } = await storage.readPhoto(id);
				if (!pair || metadata?.status !== 'active') return null;
				validateMediaRecord(metadata);
				validateMediaDataRecord(pair, { collectionId, mediaId: id });
				return pair.thumbBlob;
			});
		},
		getThumbnail(id) {
			validateRecordId(id);
			return run('read', async storage => {
				const { metadata, pair } = await storage.readPhoto(id);
				const status = await classify(id, metadata, pair, collectionId);
				return status === 'available' ? { status, blob: pair.thumbBlob } : { status };
			});
		},
		importPhotos: (files, { onStart } = {}) => importBatch(files, undefined, onStart),
		importCapture(photo) {
			return importBatch([{ ...photo, name: `Camera-${photo.capturedAt}.webp` }], prepareCapture);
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
	});
}
