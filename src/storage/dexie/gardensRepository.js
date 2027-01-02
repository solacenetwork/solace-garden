import { prepareDraftWrite } from './draftsRepository.js';
import { validateCollectionRecord } from '../collection.js';
import { validateGardenMediaRecord, validateMediaRecord } from '../mediaValidation.js';
import { validateDraftRecord } from '../draftValidation.js';
import { createUUID } from '../../utils/uuid.js';
import { StorageError, ValidationError } from '../errors.js';
import { validateRecordId, validateUtcTimestamp } from '../validation.js';
import { validateGardenTypeSelection } from '../gardenTypeValidation.js';
import {
	GARDEN_CREATION_POLICIES, GARDEN_EDITABLE_FIELDS, gardenError, requireEditableGarden, validateGardenFields,
	validateGardenCreationPolicy, validateGardenRecord, validateGardenLifecycle,
} from '../gardenValidation.js';
import {
	normalizeTemplateConfiguration, normalizeTemplateName, validateTemplateRecord,
} from '../templateValidation.js';

// A second writer in the same millisecond must still invalidate an older base.
function nextTimestamp(previous, timestamp) {
	return timestamp > previous ? timestamp : new Date(Date.parse(previous) + 1).toISOString();
}

function copy(record) {
	return record ? { ...record, typeIds: [...record.typeIds] } : null;
}

export function createGardensRepository(database, {
	randomUUID = createUUID, collectionId,
} = {}) {
	const gardens = database.table('gardens');
	const locations = database.table('locations');
	const types = database.table('gardenTypes');
	const drafts = database.table('drafts');
	const templates = database.table('gardenTemplates');
	const notes = database.table('notes');
	const listItems = database.table('listItems');
	const media = database.table('media');
	const gardenMedia = database.table('gardenMedia');
	async function run(operation, action) {
		try { return await action(); } catch (error) {
			if (error instanceof ValidationError || error instanceof StorageError) throw error;
			throw new StorageError(operation, error);
		}
	}
	async function readEdit(id) {
		const matches = await drafts.where('[kind+subjectId]').equals(['garden', id]).limit(2).toArray();
		if (matches.length > 1) throw gardenError('GARDEN_DRAFT_CONFLICT', 'Multiple unfinished edits were found.');
		const draft = matches[0] ?? null;
		if (draft) validateDraftRecord(draft);
		return draft;
	}

	async function checkEdit(id, expected) {
		const current = await readEdit(id);
		if (current?.id !== expected?.id || current?.updatedAt !== expected?.updatedAt ||
			current?.baseUpdatedAt !== expected?.baseUpdatedAt) {
			throw gardenError('GARDEN_DRAFT_CONFLICT', 'Unfinished edits changed in another tab. Reload before editing again.');
		}
		return current;
	}

	function checkBase(existing, baseUpdatedAt) {
		if (existing) requireEditableGarden(existing);
		if (!existing || existing.updatedAt !== baseUpdatedAt) {
			throw gardenError('GARDEN_EDIT_CONFLICT', 'This Garden changed or was deleted. Reload before editing again.');
		}
	}

	const collection = database.table('collection');
	const associationTables = [collection, gardens, media, gardenMedia];

	function distinctIds(values, field) {
		if (!Array.isArray(values)) throw gardenError('INVALID_ASSOCIATIONS', 'Expected an array of IDs.', field);
		const ids = [...new Set(values)];
		for (const id of ids) validateRecordId(id, field);
		return ids;
	}

	async function checkCollection() {
		const rows = await collection.limit(2).toArray();
		if (rows.length !== 1 || rows[0].collectionId !== collectionId) {
			throw gardenError('COLLECTION_MISMATCH', 'Garden collection changed.');
		}
		validateCollectionRecord(rows[0]);
	}

	async function addAssociations(gardenIds, mediaIds, createdAt, kind = 'photo') {
		await checkCollection();
		for (const photo of await media.bulkGet(mediaIds)) {
			if (!photo) throw gardenError('MISSING_MEDIA_REFERENCE', 'Garden photo metadata is missing.', 'mediaId');
			validateMediaRecord(photo);
			if (photo.kind !== kind) throw gardenError('MEDIA_KIND_MISMATCH', 'Choose a ' + kind + '.', 'mediaId');
			if (photo.status !== 'active') throw gardenError('MEDIA_DELETED', 'Photo was permanently deleted.', 'mediaId');
		}
		const pairs = gardenIds.flatMap(gardenId => mediaIds.map(mediaId => [gardenId, mediaId]));
		const existing = await gardenMedia.where('[gardenId+mediaId]').anyOf(pairs).toArray();
		const seen = new Set();
		for (const link of existing) {
			validateGardenMediaRecord(link);
			seen.add(link.gardenId + link.mediaId);
		}
		const additions = [];
		for (const [gardenId, mediaId] of pairs) {
			if (seen.has(gardenId + mediaId)) continue;
			const link = { id: randomUUID(), gardenId, mediaId, createdAt };
			validateGardenMediaRecord(link);
			additions.push(link);
		}
		if (additions.length) await gardenMedia.bulkAdd(additions);
		return additions.length;
	}

	async function listAssociations(field, values, kind = 'photo') {
		const ids = distinctIds(values, field);
		return run('list Garden photo associations', () => database.transaction('r', collection, media, gardenMedia, async () => {
			await checkCollection();
			const links = await gardenMedia.where(field).anyOf(ids).toArray();
			for (const link of links) validateGardenMediaRecord(link);
			const rows = await media.bulkGet(links.map(link => link.mediaId));
			return links.filter((_, index) => rows[index]?.kind === kind);
		}));
	}

	async function checkReferences(record) {
		if (!await locations.get(record.locationId)) {
			throw gardenError('LOCATION_NOT_FOUND', 'Garden must reference an existing Location.', 'locationId');
		}
		validateGardenTypeSelection(record.typeIds, await types.toArray());
		for (const field of ['thumbnailMediaId', 'primaryMapId']) {
			if (record[field] === null) continue;
			const image = await media.get(record[field]);
			if (!image) throw gardenError('MISSING_MEDIA_REFERENCE', 'Garden image metadata is missing.', field);
			validateMediaRecord(image);
			if (field === 'thumbnailMediaId') {
				if (image.kind !== 'photo') throw gardenError('MEDIA_KIND_MISMATCH', 'Choose a photo for the cover.', field);
			} else if (image.kind !== 'map' || image.status !== 'active' ||
				!await gardenMedia.get({ gardenId: record.id, mediaId: image.id })) {
				throw gardenError('INVALID_PRIMARY_MAP', 'Choose a linked active map.', field);
			}
		}
	}
	function prepareCreate(record, creationPolicy = GARDEN_CREATION_POLICIES.ORDINARY) {
		validateGardenFields(record, [...GARDEN_EDITABLE_FIELDS, 'status', 'isClosed',
			'primaryMapId', 'createdAt', 'updatedAt']);
		const garden = { ...record, typeIds: Array.isArray(record.typeIds) ? [...record.typeIds] : record.typeIds, id: randomUUID() };
		validateGardenRecord(garden);
		validateGardenCreationPolicy(garden, creationPolicy);
		return garden;
	}
	async function persistCreate(garden) {
		await checkReferences(garden);
		await gardens.add(garden);
		if (garden.thumbnailMediaId) {
			await addAssociations([garden.id], [garden.thumbnailMediaId], garden.createdAt);
		}
		return copy(garden);
	}
	async function prepareTemplate(garden, request) {
		if (request === undefined) return null;
		const catalog = await types.toArray();
		const template = {
			id: randomUUID(),
			name: normalizeTemplateName(request.name),
			configuration: normalizeTemplateConfiguration({
				name: garden.name,
				description: garden.description,
				locationId: garden.locationId,
				typeIds: [...garden.typeIds],
				primaryMapId: garden.primaryMapId,
			}, catalog),
			createdAt: request.createdAt,
			updatedAt: request.updatedAt,
		};
		validateTemplateRecord(template, catalog);
		return template;
	}
	async function transition(id, expected, updatedAt, operation, mutate) {
		validateRecordId(id);
		validateGardenLifecycle(expected, 'expectedLifecycle');
		validateUtcTimestamp(updatedAt, 'updatedAt');
		return run(operation, () => database.transaction('rw', gardens, async () => {
			const existing = await gardens.get(id);
			if (!existing) return false;
			if (existing.status !== expected.status || existing.isClosed !== expected.isClosed) {
				throw gardenError('STALE_GARDEN_LIFECYCLE',
					'This Garden changed after the page was loaded. Reload it and try again.');
			}
			const garden = { ...existing, ...mutate(existing), updatedAt: nextTimestamp(existing.updatedAt, updatedAt) };
			validateGardenRecord(garden);
			await gardens.put(garden);
			return true;
		}));
	}
	async function associate(gardenIds, mediaIds, createdAt, kind) {
		const targets = distinctIds(gardenIds, 'gardenId');
		const photos = distinctIds(mediaIds, 'mediaId');
		validateUtcTimestamp(createdAt, 'createdAt');
		return run('associate Garden images', () => database.transaction('rw', associationTables, async () => {
			for (const row of await gardens.bulkGet(targets)) {
				if (!row) throw gardenError('MISSING_GARDEN_ASSOCIATION', 'Garden is unavailable.', 'gardenId');
				validateGardenRecord(row);
				requireEditableGarden(row);
			}
			return addAssociations(targets, photos, createdAt, kind);
		}));
	}

	async function changeMap(id, mediaId, time, unlink) {
		validateRecordId(id);
		if (unlink || mediaId !== null) validateRecordId(mediaId, 'mediaId');
		validateUtcTimestamp(time, 'updatedAt');
		return run('change Garden map', () => database.transaction('rw', associationTables, async () => {
			await checkCollection();
			const row = await gardens.get(id);
			if (!row) throw gardenError('MISSING_GARDEN_ASSOCIATION', 'Garden is unavailable.', 'gardenId');
			validateGardenRecord(row);
			requireEditableGarden(row);
			if (mediaId !== null) {
				const map = await media.get(mediaId);
				const link = await gardenMedia.get({ gardenId: id, mediaId });
				if (map?.kind !== 'map' || map.status !== 'active' || !link) {
					throw gardenError('INVALID_PRIMARY_MAP', 'Choose an active map linked to this Garden.', 'mediaId');
				}
				validateMediaRecord(map);
				validateGardenMediaRecord(link);
				if (unlink) await gardenMedia.delete(link.id);
			}
			const primaryMapId = unlink ? null : mediaId;
			if ((!unlink || row.primaryMapId === mediaId) && row.primaryMapId !== primaryMapId) {
				await gardens.update(id, { primaryMapId, updatedAt: nextTimestamp(row.updatedAt, time) });
			}
			return true;
		}));
	}

	return Object.freeze({
		associatePhotos(ids, images, time) { return associate(ids, images, time, 'photo'); },
		associateMaps(ids, images, time) { return associate(ids, images, time, 'map'); },
		listMapAssociations(ids) { return listAssociations('gardenId', ids, 'map'); },
		listMapGardenAssociations(ids) { return listAssociations('mediaId', ids, 'map'); },
		setPrimaryMap(id, mediaId, time) { return changeMap(id, mediaId, time, false); },
		removeMapAssociation(id, mediaId, time) { return changeMap(id, mediaId, time, true); },
		listPhotoAssociations(ids) { return listAssociations('gardenId', ids); },
		listGardenAssociations(ids) { return listAssociations('mediaId', ids); },
		async list() {
			return run('list Gardens', async () => (await gardens.toArray()).map(copy));
		},
		async getById(id) {
			validateRecordId(id);
			return run('get Garden', async () => copy(await gardens.get(id)));
		},
		async getEditSnapshot(id) {
			validateRecordId(id);
			return run('load Garden editor', () => database.transaction('r', gardens, drafts, async () => {
				const garden = copy(await gardens.get(id));
				return { garden, draft: garden ? await readEdit(id) : null };
			}));
		},
		async create(record, { creationPolicy } = {}) {
			const garden = prepareCreate(record, creationPolicy);
			return run('create Garden', () => database.transaction('rw', ...associationTables, locations, types, async () => {
				return persistCreate(garden);
			}));
		},
		async createFromDraft(record, draftId, templateRequest, { creationPolicy } = {}) {
			validateRecordId(draftId, 'draftId');
			const garden = prepareCreate(record, creationPolicy);
			return run('create Garden from draft', () => database.transaction(
				'rw', ...associationTables, locations, types, drafts, templates, async () => {
					const draft = await drafts.get(draftId);
					if (!draft) {
						throw gardenError('GARDEN_DRAFT_NOT_FOUND', 'This Garden draft is no longer available.', 'draftId');
					}
					if (draft.kind !== 'garden' || draft.subjectId !== null || draft.isNew !== true) {
						throw gardenError('WRONG_DRAFT_KIND', 'This draft cannot create a Garden.', 'draftId');
					}
					const created = await persistCreate(garden);
					const template = await prepareTemplate(created, templateRequest);
					if (template) await templates.add(template);
					await drafts.delete(draftId);
					return template
						? { garden: created, template: { ...template, configuration: { ...template.configuration, typeIds: [...template.configuration.typeIds] } } }
						: created;
				},
			));
		},
		async writeEdit(id, expected, draft) {
			validateRecordId(id);
			if (draft) {
				validateDraftRecord(draft);
				if (draft.kind !== 'garden' || draft.subjectId !== id ||
					(expected && (draft.id !== expected.id || draft.updatedAt <= expected.updatedAt ||
						draft.baseUpdatedAt !== expected.baseUpdatedAt))) {
					throw gardenError('INVALID_GARDEN_EDIT', 'Invalid Garden edit revision.');
				}
			}
			return run('checkpoint Garden edit', () => database.transaction('rw', gardens, drafts, media, async () => {
				const stored = await checkEdit(id, expected);
				if (!draft) {
					if (expected) await drafts.delete(expected.id);
					return;
				}
				checkBase(await gardens.get(id), draft.baseUpdatedAt);
				const saved = await prepareDraftWrite(database, draft, stored);
				if (expected) await drafts.put(saved);
				else await drafts.add(saved);
				return saved;
			}));
		},
		async update(id, changes, edit) {
			validateRecordId(id);
			validateGardenFields(changes, [...GARDEN_EDITABLE_FIELDS, 'updatedAt'], { requireChanges: true });
			const patch = { ...changes, ...(Object.hasOwn(changes, 'typeIds') && Array.isArray(changes.typeIds)
				? { typeIds: [...changes.typeIds] } : {}) };
			return run('update Garden', () => database.transaction('rw', ...associationTables, locations, types, drafts, async () => {
				const existing = await gardens.get(id);
				if (!existing) return false;
				checkBase(existing, edit ? edit.baseUpdatedAt : existing.updatedAt);
				if (edit) {
					await checkEdit(id, edit.draft);
					if (edit.draft) {
						checkBase(existing, edit.draft.baseUpdatedAt);
						await drafts.delete(edit.draft.id);
					}
				}
				const garden = { ...existing, ...patch, updatedAt: nextTimestamp(existing.updatedAt, patch.updatedAt) };
				validateGardenRecord(garden);
				await checkReferences(garden);
				await gardens.put(garden);
				if (garden.thumbnailMediaId && garden.thumbnailMediaId !== existing.thumbnailMediaId) {
					await addAssociations([id], [garden.thumbnailMediaId], garden.updatedAt);
				}
				return true;
			}));
		},
		async removePermanently(id, updatedAt) {
			validateRecordId(id);
			validateUtcTimestamp(updatedAt, 'updatedAt');
			return run('permanently delete Garden', () => database.transaction(
				'rw', gardens, notes, listItems, gardenMedia, drafts, async () => {
					const existing = await gardens.get(id);
					if (!existing) return false;
					const [linkedNotes, linkedItems] = await Promise.all([
						notes.where('gardenId').equals(id).toArray(),
						listItems.where('gardenId').equals(id).toArray(),
					]);
					await notes.bulkPut(linkedNotes.map((record) => ({
						...record, gardenId: null, updatedAt,
					})));
					await listItems.bulkPut(linkedItems.map((record) => ({
						...record, gardenId: null, updatedAt,
					})));
					await gardenMedia.where('gardenId').equals(id).delete();
					await drafts.where('[kind+subjectId]').equals(['garden', id]).delete();
					await gardens.delete(id);
					return true;
				},
			));
		},
		async setStatus(id, status, expected, updatedAt) {
			if (!['planned', 'active'].includes(status)) {
				throw gardenError('INVALID_GARDEN_TRANSITION', 'That status requires a dedicated lifecycle operation.', 'status');
			}
			return transition(id, expected, updatedAt, 'change Garden status', (existing) => {
				if (existing.isClosed || existing.status === 'archived' || existing.status === status) {
					throw gardenError('INVALID_GARDEN_TRANSITION', 'This Garden cannot move to that status.', 'status');
				}
				return { status };
			});
		},
		async complete(id, options, expected, updatedAt) {
			if (!options || Object.getPrototypeOf(options) !== Object.prototype ||
				typeof options.close !== 'boolean' ||
				Object.keys(options).some((key) => !['close', 'notes'].includes(key))) {
				throw gardenError('INVALID_GARDEN_TRANSITION', 'Complete options are invalid.');
			}
			return transition(id, expected, updatedAt, 'complete Garden', (existing) => {
				if (existing.isClosed || existing.status === 'archived' ||
					(existing.status === 'completed' && !options.close)) {
					throw gardenError('INVALID_GARDEN_TRANSITION', 'This Garden cannot be completed.');
				}
				return {
					status: 'completed', isClosed: options.close,
					...(Object.hasOwn(options, 'notes') && options.notes !== undefined ? { notes: options.notes } : {}),
				};
			});
		},
		async close(id, options, expected, updatedAt) {
			if (!options || Object.getPrototypeOf(options) !== Object.prototype ||
				Object.keys(options).some((key) => key !== 'notes')) {
				throw gardenError('INVALID_GARDEN_TRANSITION', 'Close options are invalid.');
			}
			return transition(id, expected, updatedAt, 'close Garden', (existing) => {
				if (existing.isClosed || existing.status === 'archived') {
					throw gardenError('INVALID_GARDEN_TRANSITION', 'This Garden cannot be closed.');
				}
				return {
					isClosed: true,
					...(Object.hasOwn(options, 'notes') && options.notes !== undefined ? { notes: options.notes } : {}),
				};
			});
		},
		async reopen(id, expected, updatedAt) {
			return transition(id, expected, updatedAt, 'reopen Garden', (existing) => {
				if (!existing.isClosed || existing.status === 'archived') {
					throw gardenError('INVALID_GARDEN_TRANSITION', 'This Garden cannot be reopened.');
				}
				return { isClosed: false };
			});
		},
		async archive(id, expected, updatedAt) {
			return transition(id, expected, updatedAt, 'archive Garden', (existing) => {
				if (existing.status === 'archived') {
					throw gardenError('INVALID_GARDEN_TRANSITION', 'This Garden is already archived.');
				}
				return { status: 'archived', isClosed: true };
			});
		},
		async unarchive(id, expected, updatedAt) {
			return transition(id, expected, updatedAt, 'unarchive Garden', (existing) => {
				if (existing.status !== 'archived' || !existing.isClosed) {
					throw gardenError('INVALID_GARDEN_TRANSITION', 'This Garden is not archived.');
				}
				return { status: 'completed', isClosed: false };
			});
		},
	});
}
