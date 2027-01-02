import { preserveDraftRecovery } from '../../services/mediaReference.js';
import { StorageError, ValidationError } from '../errors.js';
import { validateRecordId } from '../validation.js';
import { GARDEN_DRAFT_CONTEXT_FIELDS, validateDraftRecord } from '../draftValidation.js';

// Edit drafts require a Garden and revision check in the same transaction.
function rejectGardenEdit(record) {
	if (record?.kind === 'garden' && record.isNew === false) {
		throw new ValidationError('WRONG_DRAFT_KIND', 'Use the Garden editor to change this draft.');
	}
}

function copyRecord(record) {
	if (!record) return null;
	return record.kind === 'garden'
		? { ...record, fields: { ...record.fields, typeIds: [...record.fields.typeIds] } }
		: { ...record };
}

function preserveGardenDraftContext(draft, existing) {
	if (draft.kind !== 'garden') return draft;
	const saved = { ...draft };
	for (const field of GARDEN_DRAFT_CONTEXT_FIELDS) {
		if (!Object.hasOwn(saved, field) && Object.hasOwn(existing, field)) {
			saved[field] = existing[field];
		}
	}
	return saved;
}

export async function prepareDraftWrite(database, draft, stored) {
	const saved = preserveDraftRecovery(draft, stored);
	if (saved.kind === 'garden' && saved.fields.thumbnailMediaId &&
		(await database.table('media').get(saved.fields.thumbnailMediaId))?.kind === 'map') {
		throw new ValidationError('MEDIA_KIND_MISMATCH', 'This cover is now a map. Reload the draft.');
	}
	return saved;
}

function validatedCopyRecord(record) {
	if (!record) return null;
	validateDraftRecord(record);
	return copyRecord(record);
}

function storageFailure(operation, error) {
	if (error instanceof ValidationError || error instanceof StorageError) {
		throw error;
	}
	throw new StorageError(operation, error);
}

export function createDraftsRepository(database) {
	const table = database.table('drafts');
	const writeTables = draft => draft.kind === 'garden' ? [table, 'media'] : [table];

	return Object.freeze({
		async getById(id) {
			validateRecordId(id, 'draftId');
			try {
				return validatedCopyRecord(await table.get(id));
			} catch (error) {
				storageFailure('get draft', error);
			}
		},

		async getForSubject(kind, subjectId) {
			validateRecordId(subjectId, 'subjectId');
			try {
				return validatedCopyRecord(await table.where('[kind+subjectId]').equals([kind, subjectId]).first());
			} catch (error) {
				storageFailure('get subject draft', error);
			}
		},

		async listByKind(kind) {
			try {
				return (await table.where('kind').equals(kind).toArray()).map(validatedCopyRecord);
			} catch (error) {
				storageFailure('list drafts', error);
			}
		},

		async save(draft) {
			validateDraftRecord(draft);
			rejectGardenEdit(draft);
			try {
				return await database.transaction('rw', writeTables(draft), async () => {
					const stored = await table.get(draft.id);
					rejectGardenEdit(stored);
					const saved = await prepareDraftWrite(database, copyRecord(draft), stored);
					await table.put(saved);
					return copyRecord(saved);
				});
			} catch (error) {
				storageFailure('save draft', error);
			}
		},

		async saveForKind(draft, expectedKind) {
			validateDraftRecord(draft);
			rejectGardenEdit(draft);
			try {
				return await database.transaction('rw', writeTables(draft), async () => {
					const existing = await table.get(draft.id);
					rejectGardenEdit(existing);
					if (existing && existing.kind !== expectedKind) {
						throw new ValidationError('WRONG_DRAFT_KIND', `This is not a ${expectedKind} draft.`, { field: 'kind' });
					}
					const saved = copyRecord({
						...draft,
						...(existing ? { createdAt: existing.createdAt } : {}),
					});
					const prepared = await prepareDraftWrite(database, saved, existing);
					await table.put(prepared);
					return copyRecord(prepared);
				});
			} catch (error) {
				storageFailure('save draft kind', error);
			}
		},

		async add(draft) {
			validateDraftRecord(draft);
			rejectGardenEdit(draft);
			try {
				return await database.transaction('rw', writeTables(draft), async () => {
					const saved = await prepareDraftWrite(database, copyRecord(draft));
					await table.add(saved);
					return copyRecord(saved);
				});
			} catch (error) {
				storageFailure('create draft', error);
			}
		},

		async saveExisting(draft, expectedKind, expectedCover) {
			validateRecordId(draft?.id, 'draftId');
			try {
				return await database.transaction('rw', writeTables(draft), async () => {
					const existing = await table.get(draft.id);
					rejectGardenEdit(existing);
					if (!existing) {
						throw new ValidationError('DRAFT_NOT_FOUND', 'This draft is no longer available.', { field: 'draftId' });
					}
					if (existing.kind !== expectedKind || draft.kind !== expectedKind) {
						throw new ValidationError('WRONG_DRAFT_KIND', `This is not a ${expectedKind} draft.`, { field: 'kind' });
					}
					const saved = copyRecord({
						...preserveGardenDraftContext(draft, existing),
						createdAt: existing.createdAt,
					});
					validateDraftRecord(saved);
					rejectGardenEdit(saved);
					if (expectedCover !== undefined && existing.fields.thumbnailMediaId !== expectedCover) {
						throw new ValidationError('GARDEN_DRAFT_CONFLICT', 'The cover changed. Reload the draft.');
					}
					const prepared = await prepareDraftWrite(database, saved, existing);
					await table.put(prepared);
					return copyRecord(prepared);
				});
			} catch (error) {
				storageFailure('save existing draft', error);
			}
		},

		async remove(id, expectedKind) {
			validateRecordId(id, 'draftId');
			try {
				return await database.transaction('rw', table, async () => {
					const draft = await table.get(id);
					if (!draft) return false;
					rejectGardenEdit(draft);
					if (expectedKind && draft.kind !== expectedKind) {
						throw new ValidationError('WRONG_DRAFT_KIND', `This is not a ${expectedKind} draft.`, { field: 'kind' });
					}
					await table.delete(id);
					return true;
				});
			} catch (error) {
				storageFailure('remove draft', error);
			}
		},
	});
}
