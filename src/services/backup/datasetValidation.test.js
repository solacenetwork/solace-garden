import { IDBFactory, IDBKeyRange } from 'fake-indexeddb';
import { describe, expect, it } from 'vitest';
import sampleData from '../../../tests/fixtures/sample-data.json';
import { createGardenDraftsService } from '../gardenDrafts.js';
import { createGardenTemplatesService } from '../gardenTemplates.js';
import { createGardensService } from '../gardens.js';
import { createListItemsService } from '../listItems.js';
import { createLocationsService } from '../locations.js';
import { createNoteDraftsService, createNotesService } from '../notes.js';
import { createGardenDatabase } from '../../storage/dexie/gardenDatabase.js';
import { initializeDexieStorage } from '../../storage/dexie/initializeDexieStorage.js';
import { DEFAULT_LOCATION_ID } from '../../storage/locationValidation.js';
import { validateBackupDataset } from './datasetValidation.js';

const DATETIME = '2026-12-02T05:00:00.000Z';
const MISSING_ID = '550e8400-e29b-41d4-a716-446655440000';
const OTHER_ID = '550e8400-e29b-41d4-a716-446655440001';
const gardenDatabase = sampleData.origins[0].indexedDB.find(({ stores }) =>
	stores.some(({ name }) => name === 'gardens'));

function fixture() {
	return structuredClone(Object.fromEntries(gardenDatabase.stores.map(({ name, records }) =>
		[name, records.map(({ value }) => value)])));
}

function freezeJson(value) {
	if (value && typeof value === 'object') {
		for (const child of Object.values(value)) freezeJson(child);
		Object.freeze(value);
	}
	return value;
}

describe('backup dataset acceptance', () => {
	it.each(['missing', 'extra', 'invalid', 'device'])('rejects a %s collection record or field', kind => {
		const dataset = fixture();
		const [row] = dataset.collection;
		if (kind === 'missing') dataset.collection = [];
		if (kind === 'extra') dataset.collection.push({ ...row, id: 'other' });
		if (kind === 'invalid') row.collectionId = 'bad';
		if (kind === 'device') row.deviceName = 'Local';
		expect(validateBackupDataset(dataset).errors).toContainEqual(expect.objectContaining({ store: 'collection' }));
	});

	it('accepts all 241 canonical records and pinpoints the intentionally stale Template Location', () => {
		const dataset = fixture();
		expect(Object.fromEntries(Object.entries(dataset).map(([store, rows]) => [store, rows.length])))
			.toEqual({ collection: 1, gardens: 125, gardenTemplates: 9, locations: 3, gardenTypes: 8, notes: 29, listItems: 48, drafts: 18, media: 0, gardenMedia: 0, tags: 0 });
		const result = validateBackupDataset(freezeJson(dataset));
		expect(result).toEqual({
			valid: true,
			errors: [],
			warnings: [expect.objectContaining({
				store: 'gardenTemplates', code: 'STALE_TEMPLATE_LOCATION', field: 'configuration.locationId',
				recordId: expect.any(String), referenceId: expect.any(String),
			})],
		});
		const [warning] = result.warnings;
		expect(dataset.gardenTemplates[warning.index]).toMatchObject({
			id: warning.recordId, configuration: { locationId: warning.referenceId },
		});
		expect(dataset.locations.some(({ id }) => id === warning.referenceId)).toBe(false);
		expect(dataset).toEqual(fixture());
	});

	it('ignores object property insertion order and preserves array order', () => {
		const dataset = fixture();
		const template = dataset.gardenTemplates[0];
		const configuration = { ...template.configuration, typeIds: ['outdoor', 'container'] };
		template.configuration = Object.fromEntries(Object.entries(configuration).reverse());
		const reversed = Object.fromEntries(Object.entries(dataset).reverse());
		const original = structuredClone(reversed);
		expect(validateBackupDataset(freezeJson(reversed)).valid).toBe(true);
		expect(reversed).toEqual(original);
		expect(template.configuration.typeIds).toEqual(['outdoor', 'container']);
	});

	it('accepts empty user stores, the renamed protected Location and the full system catalog', () => {
		const { collection, locations, gardenTypes } = fixture();
		const renamedDefault = { ...locations.find(({ id }) => id === DEFAULT_LOCATION_ID), name: 'Home' };
		const dataset = {
			gardens: [], gardenTemplates: [], notes: [], listItems: [], drafts: [], media: [], gardenMedia: [], tags: [],
			collection, locations: [renamedDefault], gardenTypes,
		};
		expect(validateBackupDataset(dataset)).toEqual({ valid: true, errors: [], warnings: [] });
	});

	it('accepts current application service writes through production repositories', async () => {
		const dependencies = { indexedDB: new IDBFactory(), IDBKeyRange };
		const storage = await initializeDexieStorage({ dependencies, now: () => DATETIME });
		expect(storage.status).toBe('ready');
		const database = createGardenDatabase(storage.databaseName, dependencies);
		try {
			const { repositories } = storage;
			const clock = { now: () => DATETIME };
			const gardens = createGardensService(repositories.gardens, clock);
			const templates = createGardenTemplatesService(repositories.gardenTemplates, clock);
			const locations = createLocationsService(repositories.locations, clock);
			const lists = createListItemsService(repositories.listItems, clock);
			const notes = createNotesService(repositories.notes, clock);
			const noteDrafts = createNoteDraftsService(repositories.drafts, clock);
			const gardenDrafts = createGardenDraftsService(repositories.drafts, clock);

			const location = await locations.create({ name: 'North Plot' });
			const garden = await gardens.create({ name: 'Test Garden', locationId: location.id, typeIds: ['raised-bed'] });
			await templates.createFromGarden({ gardenId: garden.id, name: 'North Plot Template' });
			const note = await notes.create({ text: 'A saved note', gardenId: garden.id });
			await notes.update(note.id, { gardenId: null });
			await lists.create('task', { text: 'Check seedlings', gardenId: garden.id });
			await lists.create('wishlist', { text: 'More seed trays' });
			await noteDrafts.save({ id: MISSING_ID, noteId: note.id, text: '', gardenId: null });
			await gardenDrafts.create();

			await database.open();
			const entries = await Promise.all(database.tables.map(async (table) => [table.name, await table.toArray()]));
			expect(validateBackupDataset(Object.fromEntries(entries))).toEqual({
				valid: true, errors: [], warnings: [],
			});
		} finally {
			storage.close();
			await database.delete();
		}
	});

	it.each([
		['completed', true], ['archived', true], ['active', true], ['planned', false],
	])('accepts saved Garden with status %s and closed state %s', (status, isClosed) => {
		const dataset = fixture();
		Object.assign(dataset.gardens[0], { status, isClosed });
		expect(validateBackupDataset(dataset).valid).toBe(true);
	});

	it.each([
		['gardens', 'subtitle', null],
		['gardens', 'thumbnailMediaId', null],
		['gardens', 'layoutMediaId', null],
		['gardens', 'icon', null],
		['gardens', 'color', null],
		['gardens', 'startDate', null],
		['notes', 'gardenId', null],
		['locations', 'hardinessZone', null],
		['listItems', 'gardenId', null],
		['listItems', 'quantity', null, 'wishlist'],
		['listItems', 'notes', null, 'wishlist'],
		['listItems', 'url', null, 'wishlist'],
		['drafts', 'gardenId', null, 'note'],
		['drafts', 'sourceTemplateId', null, 'garden'],
	])('requires an explicit nullable %s.%s', (store, field, value, kind) => {
		const dataset = fixture();
		const row = kind ? dataset[store].find((record) => record.kind === kind) : dataset[store][0];
		row[field] = value;
		expect(validateBackupDataset(dataset).valid).toBe(true);
		delete row[field];
		expect(validateBackupDataset(dataset)).toMatchObject({
			valid: false, errors: [expect.objectContaining({ store, recordId: row.id, field })],
		});
	});

	it.each(['gardens', 'gardenTemplates', 'locations', 'notes', 'listItems', 'drafts'])(
		'requires both canonical UTC audit timestamps on %s', (store) => {
			const dataset = fixture();
			const [record] = dataset[store];
			for (const field of ['createdAt', 'updatedAt']) {
				for (const invalid of [undefined, null, '2026-12-02T05:00:00Z', '2026-02-30T05:00:00.000Z']) {
					record[field] = invalid;
					expect(validateBackupDataset(dataset).errors).toContainEqual(expect.objectContaining({
						store, recordId: record.id, code: 'INVALID_TIMESTAMP', field,
					}));
				}
				record[field] = DATETIME;
			}
			expect(validateBackupDataset(dataset).valid).toBe(true);
		},
	);

	it.each([
		['icon', 'not-installed', 'INVALID_GARDEN_ICON'],
		['color', 'red', 'INVALID_GARDEN_COLOR'],
		['icon', 'bi-flower1', 'INVALID_GARDEN'],
		['color', '#abcdef', 'INVALID_GARDEN'],
		['layoutMediaId', MISSING_ID, 'MISSING_MEDIA_REFERENCE'],
		['thumbnailMediaId', MISSING_ID, 'MISSING_MEDIA_REFERENCE'],
		['startDate', '2025-02-29', 'INVALID_GARDEN_DATE'],
		['status', 'inactive', 'INVALID_GARDEN_LIFECYCLE'],
	])('rejects invalid Garden %s (%s)', (field, value, code) => {
		const dataset = fixture();
		dataset.gardens[0][field] = value;
		expect(validateBackupDataset(dataset).errors).toContainEqual(expect.objectContaining({
			store: 'gardens', recordId: dataset.gardens[0].id, code,
		}));
	});

	it('preserves incomplete and stale Garden edits but rejects ambiguous or malformed recovery', () => {
		const dataset = fixture();
		const edit = dataset.drafts.find(row => row.kind === 'garden' && !row.isNew);
		edit.fields.name = '';
		edit.fields.icon = 'unfinished icon';
		edit.baseUpdatedAt = DATETIME;
		const stale = validateBackupDataset(dataset);
		expect(stale.valid).toBe(true);
		expect(stale.warnings).toContainEqual(expect.objectContaining({ code: 'STALE_GARDEN_EDIT_DRAFT' }));

		dataset.drafts.push({ ...edit, id: OTHER_ID });
		expect(validateBackupDataset(dataset).errors).toContainEqual(expect.objectContaining({ code: 'MULTIPLE_GARDEN_EDIT_DRAFTS' }));
		dataset.drafts.pop();
		edit.subjectId = MISSING_ID;
		expect(validateBackupDataset(dataset).errors).toContainEqual(expect.objectContaining({ code: 'ORPHANED_GARDEN_EDIT_DRAFT' }));
		delete edit.baseUpdatedAt;
		expect(validateBackupDataset(dataset).errors).toContainEqual(expect.objectContaining({ field: 'baseUpdatedAt' }));
		edit.baseUpdatedAt = DATETIME;
		edit.fields.isClosed = true;
		expect(validateBackupDataset(dataset).errors).toContainEqual(expect.objectContaining({ code: 'INVALID_GARDEN_DRAFT_FIELDS' }));
	});

	it('rejects an unsupported draft status without applying final Garden lifecycle rules', () => {
		const dataset = fixture();
		const draft = dataset.drafts.find(({ kind }) => kind === 'garden');
		Object.assign(draft.fields, { status: 'archived', isClosed: false });
		expect(validateBackupDataset(dataset).valid).toBe(true);
		draft.fields.status = 'invalid';
		expect(validateBackupDataset(dataset).errors).toContainEqual(expect.objectContaining({
			store: 'drafts', recordId: draft.id, code: 'INVALID_GARDEN_DRAFT_FIELD', field: 'status',
		}));
	});

	it('rejects invalid Template configuration and malformed draft records', () => {
		const dataset = fixture();
		const template = dataset.gardenTemplates[0];
		template.configuration.layoutMediaId = MISSING_ID;
		const draft = dataset.drafts.find(({ kind }) => kind === 'garden');
		draft.fields.typeIds = [null];
		expect(validateBackupDataset(dataset).errors).toEqual([
			expect.objectContaining({ store: 'drafts', code: 'INVALID_GARDEN_DRAFT_FIELD', recordId: draft.id }),
			expect.objectContaining({ store: 'gardenTemplates', code: 'MISSING_MEDIA_REFERENCE', recordId: template.id }),
		]);
	});
});

describe('backup dataset relationships', () => {
	it('rejects missing, non-array and unsupported stores and malformed rows', () => {
		const dataset = fixture();
		delete dataset.drafts;
		dataset.notes = {};
		dataset.configuration = [];
		dataset.listItems.push(null);
		expect(validateBackupDataset(dataset)).toMatchObject({
			valid: false,
			errors: expect.arrayContaining([
				expect.objectContaining({ code: 'UNSUPPORTED_BACKUP_STORE', store: 'configuration' }),
				expect.objectContaining({ code: 'REQUIRED_BACKUP_STORE', store: 'drafts' }),
				expect.objectContaining({ code: 'REQUIRED_BACKUP_STORE', store: 'notes' }),
				expect.objectContaining({ code: 'INVALID_LIST_ITEM', store: 'listItems', index: 48 }),
			]),
		});
		expect(validateBackupDataset([]).errors[0].code).toBe('INVALID_BACKUP_DATASET');
	});

	it('scopes unique primary keys to their store', () => {
		const dataset = fixture();
		const row = { ...dataset.listItems[0], id: dataset.gardens[0].id };
		dataset.listItems.push(row);
		expect(validateBackupDataset(dataset).valid).toBe(true);
		dataset.listItems.push({ ...row });
		expect(validateBackupDataset(dataset).errors).toEqual([
			expect.objectContaining({ code: 'DUPLICATE_PRIMARY_KEY', store: 'listItems', recordId: row.id }),
		]);
	});

	it('requires the protected Location and rejects conflicting system identity', () => {
		const dataset = fixture();
		dataset.locations = dataset.locations.filter(({ id }) => id !== DEFAULT_LOCATION_ID);
		dataset.locations[0].isSystemDefault = true;
		expect(validateBackupDataset(dataset).errors).toEqual(expect.arrayContaining([
			expect.objectContaining({ code: 'MISSING_DEFAULT_LOCATION', store: 'locations', recordId: DEFAULT_LOCATION_ID }),
			expect.objectContaining({
				code: 'INVALID_LOCATION_SYSTEM_STATE', store: 'locations', recordId: dataset.locations[0].id,
			}),
		]));
	});

	it('requires the complete catalog and validates Garden and Template Type links', () => {
		const dataset = fixture();
		dataset.gardenTypes = dataset.gardenTypes.filter(({ id }) => id !== 'container');
		dataset.gardenTypes[0].sortOrder = 20;
		dataset.gardens[0].typeIds = ['container'];
		dataset.gardenTemplates[0].configuration.typeIds = ['container'];
		expect(validateBackupDataset(dataset).errors).toEqual(expect.arrayContaining([
			expect.objectContaining({ store: 'gardenTypes', code: 'INCOMPLETE_GARDEN_TYPE_CATALOG', recordId: 'container' }),
			expect.objectContaining({ store: 'gardenTypes', code: 'CONFLICTING_GARDEN_TYPE_DEFINITION' }),
			expect.objectContaining({ store: 'gardens', code: 'MISSING_GARDEN_TYPE_REFERENCE', referenceId: 'container' }),
			expect.objectContaining({
				store: 'gardenTemplates', code: 'MISSING_GARDEN_TYPE_REFERENCE',
				field: 'configuration.typeIds', referenceId: 'container',
			}),
		]));
	});

	it('rejects dangling saved Garden Location and saved Note or List Garden associations', () => {
		const dataset = fixture();
		dataset.gardens[0].locationId = MISSING_ID;
		dataset.notes[0].gardenId = MISSING_ID;
		dataset.listItems[0].gardenId = MISSING_ID;
		expect(validateBackupDataset(dataset).errors).toEqual([
			expect.objectContaining({ store: 'gardens', code: 'MISSING_GARDEN_LOCATION', referenceId: MISSING_ID }),
			expect.objectContaining({ store: 'notes', code: 'MISSING_GARDEN_ASSOCIATION', referenceId: MISSING_ID }),
			expect.objectContaining({ store: 'listItems', code: 'MISSING_GARDEN_ASSOCIATION', referenceId: MISSING_ID }),
		]);
	});

	it('preserves unfinished drafts and reports all recoverable references', () => {
		const dataset = fixture();
		const garden = dataset.drafts.find(({ kind, preferredEditor }) => kind === 'garden' && preferredEditor === 'wizard');
		Object.assign(garden.fields, {
			name: '', startDate: 'incomplete', endDate: '', icon: 'unfinished icon',
			color: '#12', locationId: MISSING_ID, typeIds: ['type-no-longer-available', 'outdoor'],
		});
		Object.assign(garden, { sourceTemplateId: MISSING_ID, currentStepId: 'retired-step' });
		const note = dataset.drafts.find(({ kind }) => kind === 'note');
		Object.assign(note, { isNew: false, subjectId: MISSING_ID, gardenId: MISSING_ID, text: '' });
		const duplicateEdit = { ...note, id: OTHER_ID, gardenId: null };
		dataset.drafts.push(duplicateEdit);
		const original = structuredClone(dataset);
		const { valid, errors, warnings } = validateBackupDataset(freezeJson(dataset));
		expect(valid).toBe(true);
		expect(errors).toEqual([]);
		expect(warnings).toHaveLength(9);
		expect(warnings).toEqual(expect.arrayContaining([
			expect.objectContaining({ store: 'gardenTemplates', code: 'STALE_TEMPLATE_LOCATION' }),
			...['STALE_DRAFT_TEMPLATE', 'UNAVAILABLE_DRAFT_LOCATION', 'UNAVAILABLE_DRAFT_TYPE', 'UNKNOWN_DRAFT_WIZARD_STEP']
				.map((code) => expect.objectContaining({ code, store: 'drafts', recordId: garden.id })),
			expect.objectContaining({ code: 'UNAVAILABLE_DRAFT_GARDEN', recordId: note.id }),
			expect.objectContaining({ code: 'ORPHANED_NOTE_EDIT_DRAFT', recordId: note.id }),
			expect.objectContaining({ code: 'ORPHANED_NOTE_EDIT_DRAFT', recordId: duplicateEdit.id }),
			expect.objectContaining({
				code: 'MULTIPLE_NOTE_EDIT_DRAFTS', recordId: duplicateEdit.id, relatedRecordId: note.id,
				referenceId: MISSING_ID,
			}),
		]));
		expect(dataset).toEqual(original);
	});

	it('warns about multiple edit drafts even when the saved Note exists', () => {
		const dataset = fixture();
		const [first, second] = dataset.drafts.filter(({ kind }) => kind === 'note');
		for (const draft of [first, second]) {
			Object.assign(draft, { isNew: false, subjectId: dataset.notes[0].id, gardenId: null, text: '' });
		}
		const { valid, warnings } = validateBackupDataset(dataset);
		expect(valid).toBe(true);
		expect(warnings.filter(({ store }) => store === 'drafts')).toEqual([
			expect.objectContaining({
				code: 'MULTIPLE_NOTE_EDIT_DRAFTS', recordId: second.id, relatedRecordId: first.id,
				referenceId: dataset.notes[0].id,
			}),
		]);
	});
});
