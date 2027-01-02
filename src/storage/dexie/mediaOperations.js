import Dexie from 'dexie';
import { advanceReferenceRevision, recoveryEligibility, referenceFields } from '../../services/mediaReference.js';
import { validateDraftRecord } from '../draftValidation.js';
import { validateTemplateRecord } from '../templateValidation.js';
import { pairBytes } from '../../services/photoStorage.js';
import { checkExistingPhoto, reclassificationBlockers, requireIdenticalPair, requireTombstone, verifyPair } from '../../services/media.js';
import { validateCollectionRecord } from '../collection.js';
import { ValidationError } from '../errors.js';
import { requireEditableGarden, validateGardenRecord } from '../gardenValidation.js';
import { validateMediaRecord, validateTagRecord } from '../mediaValidation.js';
import { withMediaAccess, withMediaPublication } from './applicationAccess.js';
import { CONTROL_DATABASE_NAME } from './constants.js';
import { validateConfiguration, validateControlSchema } from './controlDatabase.js';
import { openWithTimeout } from './databaseLifecycle.js';
import { validateGardenSchema } from './gardenDatabase.js';
import { matchesMediaIdentity, openVerifiedMedia, uniqueOwner } from './mediaDatabase.js';

function unavailable() {
	return Object.assign(new Error('Verified Media storage is unavailable.'), { code: 'MEDIA_UNAVAILABLE' });
}

export function mediaOperations({ gardenDatabase: garden, collectionId, media, dependencies, locks }) {
	return (mode, work) => withMediaAccess(locks, mode, async requireAccess => {
		if (!garden.isOpen() || !media) throw unavailable();
		const control = await openWithTimeout(CONTROL_DATABASE_NAME, dependencies);
		let images;
		try {
			if (!control || !validateControlSchema(control) || !validateGardenSchema(garden)) throw unavailable();
			images = await openVerifiedMedia(media.name, collectionId, dependencies);
			if (!images) throw unavailable();
			const photos = garden.table('media');
			const links = garden.table('gardenMedia');
			const pairs = images.table('mediaData');

			function checkOpen() {
				requireAccess();
				if (!garden.isOpen() || !images.isOpen() || !control.isOpen()) throw unavailable();
			}
			async function checkCollection() {
				const rows = await garden.table('collection').limit(2).toArray();
				if (rows.length !== 1 || rows[0].collectionId !== collectionId) throw unavailable();
				validateCollectionRecord(rows[0]);
			}
			async function checkIdentity() {
				const rows = await images.table('identity').limit(2).toArray();
				if (rows.length !== 1 || !matchesMediaIdentity(rows[0], images.name, collectionId) ||
					rows[0].createdAt !== media.createdAt) throw unavailable();
			}

			// No cross-database transaction exists. Revalidate the live bindings
			// between commits, then recheck the target identity inside each write.
			async function checkActiveGarden() {
				checkOpen();
				await control.transaction('r', control.tables, async () => {
					const configs = await control.table('configuration').limit(2).toArray();
					const current = configs[0];
					if (configs.length !== 1 || !validateConfiguration(current) || current.recoveryState !== null ||
						current.activeDatabase !== garden.name || current.activeMediaDatabase !== images.name ||
						!uniqueOwner(await control.table('collectionRegistry').toArray(), collectionId, garden.name, images.name)) {
						throw unavailable();
					}
				});
				await checkCollection();
				checkOpen();
			}

			async function checkOwnership() {
				await checkActiveGarden();
				await checkIdentity();
				checkOpen();
			}

			async function writePair(action) {
				await checkActiveGarden();
				return images.transaction('rw', 'identity', pairs, async () => {
					await checkIdentity();
					checkOpen();
					const result = await action();
					checkOpen();
					return result;
				});
			}

			async function save(input, commit) {
				await checkOwnership();
				const { metadata, associations } = input;
				return garden.transaction(commit ? 'rw' : 'r', ['collection', 'media', 'gardenMedia', 'gardens', 'tags'], async () => {
					await checkCollection();
					const existing = await photos.get(metadata.id);
					const linked = await links.where('mediaId').equals(metadata.id).toArray();
					const occupied = await links.bulkGet(associations.map(link => link.id));
					const complete = checkExistingPhoto(input, existing, linked, occupied);
					if (!complete && await photos.where('contentHash').equals(metadata.contentHash)
						.filter(row => row.status === 'active' && row.kind !== metadata.kind).first()) {
						throw new ValidationError('CROSS_KIND_DUPLICATE', 'This image already exists in the other category.');
					}
					for (const tag of await garden.table('tags').bulkGet(metadata.tagIds)) {
						if (!tag) throw new ValidationError('MISSING_TAG_REFERENCE', 'Photo tag is unavailable.');
						validateTagRecord(tag);
					}
					for (const row of await garden.table('gardens').bulkGet(associations.map(link => link.gardenId))) {
						if (!row) throw new ValidationError('MISSING_GARDEN_ASSOCIATION', 'Garden is unavailable.');
						validateGardenRecord(row);
						if (!complete) requireEditableGarden(row);
					}
					checkOpen();
					if (commit && !complete) {
						await photos.add(metadata);
						if (associations.length) await links.bulkAdd(associations);
						checkOpen();
					}
					return complete;
				});
			}

			return await work({
				publish: action => withMediaPublication(locks, action),
				async referenceRecovery(type, id, action, expectedId, replacementId, now) {
					await checkOwnership();
					const template = type === 'template';
					const table = garden.table(template ? 'gardenTemplates' : 'drafts');
					const { container, current, previous, kind } = referenceFields(type);
					return garden.transaction(action === 'check' ? 'r' : 'rw',
						['collection', 'gardens', 'media', table.name, 'gardenTypes'], async () => {
							await checkCollection();
							const row = await table.get(id);
							if (!row || (!template && row.kind !== 'garden')) {
								throw new ValidationError('REFERENCE_NOT_FOUND', 'Garden draft or template unavailable.');
							}
							const catalog = template && await garden.table('gardenTypes').toArray();
							const validate = () => template ? validateTemplateRecord(row, catalog) : validateDraftRecord(row);
							validate();
							const owner = !template && !row.isNew ? await garden.table('gardens').get(row.subjectId) : null;
							const readOnly = !template && !row.isNew && (!owner || owner.isClosed || owner.status === 'archived');
							const image = row[previous] && await photos.get(row[previous]);
							if (image) validateMediaRecord(image);
							const state = recoveryEligibility(type, row, image, readOnly);
							if (action === 'check') return state;
							if (expectedId !== state.mediaId || !(action === 'restore' ? state.canRestore : state.canDismiss)) {
								throw new ValidationError('RECOVERY_UNAVAILABLE', 'The selection changed or recovery is unavailable.');
							}
							if (action === 'replace') {
								const replacement = await photos.get(replacementId);
								if (replacement?.kind !== kind || replacement.status !== 'active') {
									throw new ValidationError('INVALID_REPLACEMENT', 'Choose an active ' + kind + '.');
								}
								validateMediaRecord(replacement);
								row[container][current] = replacementId;
							} else if (action === 'restore') {
								row[container][current] = expectedId;
							}
							delete row[previous];
							advanceReferenceRevision(row, now());
							validate();
							await table.put(row);
							checkOpen();
							return row;
						});
				},
				async classification(id, kind, commit, now) {
					await checkOwnership();
					const template = kind === 'photo';
					const table = garden.table(template ? 'gardenTemplates' : 'drafts');
					const { container, current, previous } = referenceFields(template ? 'template' : 'draft');
					return garden.transaction(commit ? 'rw' : 'r', ['collection', 'gardens', 'media', 'gardenMedia', table.name, 'gardenTypes'], async () => {
						await checkCollection();
						const record = await photos.get(id);
						if (!record) throw new ValidationError('MEDIA_NOT_FOUND', 'Image is unavailable.');
						validateMediaRecord(record);
						if (record.status !== 'active' || record.kind === kind) {
							throw new ValidationError('MEDIA_CONFLICT', 'Image changed. Reload before changing its category.');
						}
						const linked = new Set((await links.where('mediaId').equals(id).toArray()).map(link => link.gardenId));
						const gardens = await garden.table('gardens').toArray();
						const affected = await table.filter(row =>
							(template || row.kind === 'garden') && row[container][current] === id).toArray();
						// An uncommitted cover need not have a gardenMedia link.
						if (!template) {
							for (const draft of affected) if (!draft.isNew) linked.add(draft.subjectId);
						}
						const blockers = reclassificationBlockers(id, gardens, linked);
						const allowed = blockers.length === 0;
						if (!allowed || !commit) return { allowed, blockers };
						const changed = { ...record, kind, updatedAt: now() };
						validateMediaRecord(changed);
						const catalog = template && affected.length ? await garden.table('gardenTypes').toArray() : null;
						for (const row of affected) {
							row[previous] = id;
							row[container][current] = null;
							advanceReferenceRevision(row, changed.updatedAt);
							if (template) validateTemplateRecord(row, catalog);
							else validateDraftRecord(row);
							await table.put(row);
						}
						await photos.put(changed);
						checkOpen();
						return { allowed, blockers, record: changed };
					});
				},
				async findDuplicate(hash, matches, kind) {
					await checkOwnership();
					const ids = await photos.where('contentHash').equals(hash).primaryKeys();
					for (const id of ids) {
						const record = await photos.get(id);
						if (record?.status !== 'active' || record.contentHash !== hash) continue;
						if (record.kind !== kind) return record;
						const pair = await pairs.get(id);
						if (pair && pair.collectionId !== collectionId) throw unavailable();
						if (await matches(record, pair)) {
							await checkOwnership();
							return record;
						}
					}
				},
				async listPhotos(ids) {
					await checkOwnership();
					const rows = ids ? (await photos.bulkGet(ids)).filter(Boolean) : await photos.toArray();
					await checkOwnership();
					return rows;
				},
				async linkedGardens(id) {
					await checkOwnership();
					const associations = await links.where('mediaId').equals(id).toArray();
					const rows = await garden.table('gardens').bulkGet(associations.map(link => link.gardenId));
					await checkOwnership();
					return rows.filter(Boolean).map(row => {
						validateGardenRecord(row);
						return { id: row.id, name: row.name };
					});
				},
				async readPhoto(id, kind = 'photo') {
					await checkOwnership();
					const metadata = await photos.get(id);
					const pair = metadata?.status === 'active' && metadata.kind === kind ? await pairs.get(id) : null;
					await checkOwnership();
					return { metadata, pair };
				},
				async photoBytes(ids) {
					await checkOwnership();
					let bytes = 0;
					const rows = ids ? pairs.where(':id').anyOf(ids) : pairs;
					await rows.each(pair => { bytes += pairBytes(pair); });
					await checkOwnership();
					return bytes;
				},
				async gardenBytes() {
					const encoder = new TextEncoder();
					let bytes = 0;
					await garden.transaction('r', garden.tables, async () => {
						for (const table of garden.tables) {
							await table.each(row => { bytes += encoder.encode(JSON.stringify(row)).length; });
						}
					});
					return bytes;
				},
				checkSave: input => save(input, false),
				async commitPhoto(input) {
					// An interrupted first phase may have left only this pair. Confirm
					// durable bytes before publishing metadata on either path.
					checkOpen();
					await requireIdenticalPair(await pairs.get(input.metadata.id), input.pair);
					return save(input, true);
				},
				async ensurePair(pair, { complete, fresh, beforeAdd }) {
					// Estimates run outside IDB transactions but inside exclusive access.
					const needsCapacity = !complete && (fresh || !await pairs.get(pair.id));
					if (needsCapacity) await beforeAdd();
					return writePair(async () => {
						const existing = await pairs.get(pair.id);
						if (existing) {
							if (fresh) throw unavailable();
							await Dexie.waitFor(requireIdenticalPair(existing, pair));
							return false;
						}
						// A completed import with missing binaries requires recovery.
						if (complete) throw new ValidationError('MEDIA_CONFLICT', 'Stored photo has no binary pair.');
						if (!needsCapacity) throw unavailable();
						await pairs.add(pair);
						return true;
					});
				},
				async markDeleted(id, deletedAt) {
					await checkOwnership();
					return garden.transaction('rw', 'collection', photos, async () => {
						await checkCollection();
						const record = await photos.get(id);
						if (!record) throw new ValidationError('MEDIA_NOT_FOUND', 'No photo metadata for this ID.');
						validateMediaRecord(record);
						if (record.kind !== 'photo') throw new ValidationError('MEDIA_KIND_MISMATCH', 'Choose a photo.');
						checkOpen();
						if (record.status === 'deleted') return record;
						const tombstone = { ...record, status: 'deleted', deletedAt, updatedAt: deletedAt };
						await photos.put(tombstone);
						checkOpen();
						return tombstone;
					});
				},
				async removePair(tombstone) {
					await writePair(async () => {
						const pair = await pairs.get(tombstone.id);
						// Keep this pair locked through verification. The function form of
						// waitFor runs the independent control/Garden reads outside this transaction.
						await Dexie.waitFor(async () => {
							if (pair) await verifyPair(tombstone, pair, collectionId);
							await checkActiveGarden();
							requireTombstone(await photos.get(tombstone.id), tombstone);
						});
						checkOpen();
						if (pair) await pairs.delete(tombstone.id);
					});
				},
				async scan(onTotal, visit) {
					await checkOwnership();
					const ids = new Set(await photos.toCollection().primaryKeys());
					for (const id of await pairs.toCollection().primaryKeys()) ids.add(id);
					onTotal(ids.size);
					// Keep at most one photo pair in memory. Never materialize the blob store.
					for (const id of ids) {
						checkOpen();
						await visit(id, await photos.get(id), await pairs.get(id));
					}
					await checkOwnership();
				},
			});
		} finally {
			images?.close();
			control?.close();
		}
	});
}
