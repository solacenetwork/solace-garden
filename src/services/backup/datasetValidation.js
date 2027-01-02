import gardenWizardSteps from '../../pages/Gardens/gardenWizard.steps.json' with { type: 'json' };
import { ValidationError } from '../../storage/errors.js';
import { GARDEN_TYPE_DEFINITIONS } from '../../storage/gardenTypeValidation.js';
import { DEFAULT_LOCATION_ID } from '../../storage/locationValidation.js';
import { recordDefinitions as datasets } from './definition.js';

const supportedStores = new Set(datasets.map(({ store }) => store));
const wizardStepIds = new Set(gardenWizardSteps.map(({ id }) => id));

export function validateBackupDataset(dataset) {
	const errors = [];
	const warnings = [];

	if (!dataset || Object.getPrototypeOf(dataset) !== Object.prototype) {
		errors.push({ code: 'INVALID_BACKUP_DATASET', message: 'Expected an object containing the supported stores.' });
		return { valid: false, errors, warnings };
	}

	for (const store of Object.keys(dataset)) {
		if (!supportedStores.has(store)) {
			errors.push({ code: 'UNSUPPORTED_BACKUP_STORE', message: 'Store is outside the backup definition.', store });
		}
	}

	if (Array.isArray(dataset.collection) && dataset.collection.length !== 1) {
		errors.push({ code: 'INVALID_COLLECTION_COUNT', store: 'collection', message: 'Expected exactly one collection.' });
	}

	const storeIds = new Map();
	const checkedRecords = new Map();
	for (const { store, validateRecord } of datasets) {
		if (!Object.hasOwn(dataset, store) || !Array.isArray(dataset[store])) {
			errors.push({ code: 'REQUIRED_BACKUP_STORE', message: 'Store must be present as a record array.', store });
			continue;
		}

		const ids = new Set();
		const accepted = [];
		storeIds.set(store, ids);
		checkedRecords.set(store, accepted);
		for (const [index, record] of dataset[store].entries()) {
			const context = { store, index };
			if (typeof record?.id === 'string') {
				context.recordId = record.id;
				if (ids.has(record.id)) {
					errors.push({
						...context, code: 'DUPLICATE_PRIMARY_KEY', field: 'id',
						message: 'Primary key occurs more than once in this store.',
					});
				}
				ids.add(record.id);
			}
			try {
				validateRecord(record);
				accepted.push({ record, context });
			} catch (error) {
				if (!(error instanceof ValidationError)) throw error;
				errors.push({ ...context, code: error.code, message: error.message, field: error.field });
			}
		}
	}

	const locations = storeIds.get('locations');
	if (locations && !locations.has(DEFAULT_LOCATION_ID)) {
		errors.push({
			code: 'MISSING_DEFAULT_LOCATION', message: 'The protected Default Location is required.',
			store: 'locations', recordId: DEFAULT_LOCATION_ID,
		});
	}
	const types = storeIds.get('gardenTypes');
	for (const { id, name } of GARDEN_TYPE_DEFINITIONS) {
		if (types && !types.has(id)) {
			errors.push({
				code: 'INCOMPLETE_GARDEN_TYPE_CATALOG', message: `The built-in ${name} Garden Type is required.`,
				store: 'gardenTypes', recordId: id,
			});
		}
	}

	function checkReference(context, targetStore, referenceId, field, issue, issues = errors) {
		const targetIds = storeIds.get(targetStore);
		if (referenceId !== null && targetIds && !targetIds.has(referenceId)) {
			issues.push({ ...context, ...issue, field, targetStore, referenceId });
		}
	}

	const tagNames = new Set();
	for (const { record, context } of checkedRecords.get('tags') ?? []) {
		const key = record.name.normalize('NFC').toLowerCase();
		if (tagNames.has(key)) errors.push({
			...context, code: 'DUPLICATE_TAG_NAME', field: 'name', message: 'Tag names must be unique regardless of case.',
		});
		tagNames.add(key);
	}
	for (const { record, context } of checkedRecords.get('media') ?? []) {
		for (const id of record.tagIds) checkReference(context, 'tags', id, 'tagIds', {
			code: 'MISSING_TAG_REFERENCE', message: 'Image tag must reference an existing definition.',
		});
	}
	// Tombstones remain valid targets. Binary availability is not an SGA invariant.
	const missingMedia = { code: 'MISSING_MEDIA_REFERENCE', message: 'Image reference requires existing metadata.' };
	const associations = new Set();
	for (const { record, context } of checkedRecords.get('gardenMedia') ?? []) {
		checkReference(context, 'gardens', record.gardenId, 'gardenId', {
			code: 'MISSING_GARDEN_ASSOCIATION', message: 'Image association must reference an existing Garden.',
		});
		checkReference(context, 'media', record.mediaId, 'mediaId', missingMedia);
		const key = record.gardenId + '/' + record.mediaId;
		if (associations.has(key)) errors.push({
			...context, code: 'DUPLICATE_GARDEN_MEDIA', field: 'mediaId', message: 'Image is already linked to this Garden.',
		});
		associations.add(key);
	}

	const images = new Map((checkedRecords.get('media') ?? []).map(({ record }) => [record.id, record]));
	function checkMap(context, id, field, gardenId) {
		checkReference(context, 'media', id, field, missingMedia);
		const map = images.get(id);
		if (map && (map.kind !== 'map' || map.status !== 'active' ||
			(gardenId && !associations.has(gardenId + '/' + id)))) {
			errors.push({ ...context, code: 'INVALID_PRIMARY_MAP', field, referenceId: id,
				message: 'Primary maps must be active maps linked to their Garden.' });
		}
	}

	const missingType = {
		code: 'MISSING_GARDEN_TYPE_REFERENCE', message: 'Selected Garden Type is missing from the catalog.',
	};
	for (const { record, context } of checkedRecords.get('gardens') ?? []) {
		checkMap(context, record.primaryMapId, 'primaryMapId', record.id);
		checkReference(context, 'media', record.thumbnailMediaId, 'thumbnailMediaId', missingMedia);
		if (images.get(record.thumbnailMediaId)?.kind === 'map') {
			errors.push({ ...context, code: 'MEDIA_KIND_MISMATCH', field: 'thumbnailMediaId', message: 'Covers require photos.' });
		}
		checkReference(context, 'locations', record.locationId, 'locationId', {
			code: 'MISSING_GARDEN_LOCATION', message: 'Garden must reference an existing Location.',
		});
		for (const typeId of record.typeIds) checkReference(context, 'gardenTypes', typeId, 'typeIds', missingType);
	}
	for (const { record: { configuration, previousPrimaryMapId }, context } of checkedRecords.get('gardenTemplates') ?? []) {
		if (previousPrimaryMapId) checkReference(context, 'media', previousPrimaryMapId, 'previousPrimaryMapId', missingMedia);
		checkMap(context, configuration.primaryMapId, 'configuration.primaryMapId');
		checkReference(context, 'locations', configuration.locationId, 'configuration.locationId', {
			code: 'STALE_TEMPLATE_LOCATION', message: 'Template refers to a Location that is no longer available.',
		}, warnings);
		for (const typeId of configuration.typeIds) {
			checkReference(context, 'gardenTypes', typeId, 'configuration.typeIds', missingType);
		}
	}
	for (const store of ['notes', 'listItems']) {
		for (const { record, context } of checkedRecords.get(store) ?? []) {
			checkReference(context, 'gardens', record.gardenId, 'gardenId', {
				code: 'MISSING_GARDEN_ASSOCIATION', message: 'Saved Garden association must reference an existing Garden.',
			});
		}
	}

	const noteEdits = new Map();
	const gardenEdits = new Set();
	const gardenVersions = new Map((checkedRecords.get('gardens') ?? []).map(({ record }) => [record.id, record.updatedAt]));
	for (const { record, context } of checkedRecords.get('drafts') ?? []) {
		if (record.kind === 'garden') {
			if (!record.isNew) {
				checkReference(context, 'gardens', record.subjectId, 'subjectId', {
					code: 'ORPHANED_GARDEN_EDIT_DRAFT', message: 'Garden edit draft has no saved Garden.',
				});
				if (gardenEdits.has(record.subjectId)) errors.push({
					...context, code: 'MULTIPLE_GARDEN_EDIT_DRAFTS', field: 'subjectId',
					message: 'Only one edit draft is allowed per Garden.',
				});
				gardenEdits.add(record.subjectId);
				if (gardenVersions.has(record.subjectId) && gardenVersions.get(record.subjectId) !== record.baseUpdatedAt) {
					warnings.push({ ...context, code: 'STALE_GARDEN_EDIT_DRAFT', field: 'baseUpdatedAt',
						message: 'The Garden changed since this draft was started.' });
				}
			}
			if (record.previousThumbnailMediaId) {
				checkReference(context, 'media', record.previousThumbnailMediaId, 'previousThumbnailMediaId', missingMedia);
			}
			checkReference(context, 'media', record.fields.thumbnailMediaId, 'fields.thumbnailMediaId', {
				code: 'UNAVAILABLE_DRAFT_IMAGE', message: 'Garden draft image is unavailable.',
			}, warnings);
			if (images.get(record.fields.thumbnailMediaId)?.kind === 'map') {
				warnings.push({ ...context, code: 'UNAVAILABLE_DRAFT_IMAGE', field: 'fields.thumbnailMediaId',
					message: 'Choose a new cover photo. The saved selection is now a map.' });
			}
			if (record.isNew) checkReference(context, 'gardenTemplates', record.sourceTemplateId, 'sourceTemplateId', {
				code: 'STALE_DRAFT_TEMPLATE', message: 'Garden draft source Template is no longer available.',
			}, warnings);
			checkReference(context, 'locations', record.fields.locationId || null, 'fields.locationId', {
				code: 'UNAVAILABLE_DRAFT_LOCATION', message: 'Garden draft Location selection is unavailable.',
			}, warnings);
			for (const typeId of new Set(record.fields.typeIds)) {
				checkReference(context, 'gardenTypes', typeId, 'fields.typeIds', {
					code: 'UNAVAILABLE_DRAFT_TYPE', message: 'Garden draft Type selection is unavailable.',
				}, warnings);
			}
			if (record.preferredEditor === 'wizard' && !wizardStepIds.has(record.currentStepId)) {
				warnings.push({
					...context, code: 'UNKNOWN_DRAFT_WIZARD_STEP', field: 'currentStepId',
					message: 'Garden draft refers to a Wizard step that is no longer available.',
					referenceId: record.currentStepId,
				});
			}
			continue;
		}

		checkReference(context, 'gardens', record.gardenId, 'gardenId', {
			code: 'UNAVAILABLE_DRAFT_GARDEN', message: 'Note draft Garden association is no longer available.',
		}, warnings);
		if (record.subjectId === null) continue;
		checkReference(context, 'notes', record.subjectId, 'subjectId', {
			code: 'ORPHANED_NOTE_EDIT_DRAFT', message: 'Note edit draft refers to a saved Note that is no longer available.',
		}, warnings);
		const otherDraftId = noteEdits.get(record.subjectId);
		if (otherDraftId && otherDraftId !== record.id) {
			warnings.push({
				...context, code: 'MULTIPLE_NOTE_EDIT_DRAFTS', field: 'subjectId',
				message: 'More than one edit draft refers to the same saved Note.',
				targetStore: 'notes', referenceId: record.subjectId, relatedRecordId: otherDraftId,
			});
		} else {
			noteEdits.set(record.subjectId, record.id);
		}
	}

	return { valid: errors.length === 0, errors, warnings };
}
