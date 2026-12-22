import { readFileSync } from 'node:fs';
import Dexie from 'dexie';
import { IDBFactory, IDBKeyRange } from 'fake-indexeddb';
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import { createDraftAutosave } from './draftAutosave.js';
import {
	EMPTY_GARDEN_DRAFT_FIELDS, copyGardenDraftFields, createGardenDraftPersistence,
	createGardenDraftsService, gardenInputFromDraftFields,
} from './gardenDrafts.js';
import { createGardensService } from './gardens.js';
import { createGardenTemplatesService } from './gardenTemplates.js';
import { createNoteDraftsService } from './notes.js';
import { createLocationsService, DEFAULT_LOCATION_ID } from './locations.js';
import { validateDraftRecord } from '../storage/draftValidation.js';
import { createGardenEditSession, gardenEditRecovery } from './gardenEdits.js';
import { createGardenDatabase } from '../storage/dexie/gardenDatabase.js';
import { initializeDexieStorage } from '../storage/dexie/initializeDexieStorage.js';

const FIRST_DRAFT = '38c2bed1-0e03-4187-aefd-233ca7b037c2';
const SECOND_DRAFT = 'fe1cbe08-4384-4dfa-9357-4ed87eea0398';
const NOTE_DRAFT = 'c707274f-b57b-4b1a-9346-a3c16f00008f';
const SOURCE_TEMPLATE = '550e8400-e29b-41d4-a716-446655440010';
const CREATED = '2026-11-07T18:00:00.000Z';
const UPDATED = '2026-11-07T18:05:00.000Z';

describe('Garden draft fixture contract', () => {
	it('validates populated Garden drafts with the current repository contract', async () => {
		const storageState = JSON.parse(readFileSync(
			new URL('../../tests/fixtures/sample-data.json', import.meta.url),
			'utf8',
		));
		const database = storageState.origins
			.flatMap(({ indexedDB = [] }) => indexedDB)
			.find(({ name }) => name.startsWith('solace-garden-data-'));
		const draftsStore = database?.stores.find(({ name }) => name === 'drafts');
		expect(draftsStore).toBeDefined();
		const gardenDrafts = draftsStore.records
			.map(({ value }) => value)
			.filter(({ kind }) => kind === 'garden');
		expect(gardenDrafts.filter(draft => draft.isNew)).toHaveLength(13);
		expect(gardenDrafts.filter(draft => !draft.isNew)).toHaveLength(1);
		for (const draft of gardenDrafts) validateDraftRecord(draft);
	});
});

function fields(overrides = {}) {
	return {
		name: 'Tomatoes', subtitle: '', icon: null, color: null, thumbnailMediaId: null, description: '', locationId: DEFAULT_LOCATION_ID,
		typeIds: [], startDate: '', endDate: '', status: 'planned', isClosed: false,
		saveAsTemplate: false, ...overrides,
	};
}

describe('Recoverable Garden drafts', () => {
	let dependencies, storage, drafts, gardens, notes;
	beforeEach(async () => {
		dependencies = { indexedDB: new IDBFactory(), IDBKeyRange };
		storage = await initializeDexieStorage({ dependencies });
		drafts = createGardenDraftsService(storage.repositories.drafts, {
			now: () => CREATED, randomUUID: () => FIRST_DRAFT,
		});
		gardens = createGardensService(storage.repositories.gardens, { now: () => UPDATED });
		notes = createNoteDraftsService(storage.repositories.drafts, { now: () => CREATED });
	});
	afterEach(async () => {
		storage?.close();
		for (const { name } of await dependencies.indexedDB.databases()) {
			await new Dexie(name, dependencies).delete();
		}
	});

	it('serializes competing edit drafts and commits only the latest revision atomically', async () => {
		const garden = await gardens.create({ name: 'Original', locationId: DEFAULT_LOCATION_ID });
		const { status, isClosed, saveAsTemplate, ...editable } = fields({ notes: 'Pending' });
		const open = initialDraft => createGardenEditSession({
			repository: storage.repositories.gardens, garden, initialDraft, onStatus: vi.fn(),
		});
		const read = () => storage.repositories.drafts.getForSubject('garden', garden.id);
		const first = open(null);
		const second = open(null);
		first.change(editable, true);
		second.change({ ...editable, notes: 'Other' }, true);
		const results = await Promise.allSettled([first.prepareSave(), second.prepareSave()]);
		expect(results.map(r => r.status).sort()).toEqual(['fulfilled', 'rejected']);
		const original = await read();
		expect(original).toMatchObject({ subjectId: garden.id, isNew: false, baseUpdatedAt: garden.updatedAt });
		expect(gardenEditRecovery(garden, original)).toBe('recovered');
		expect(gardenEditRecovery({ ...garden, isClosed: true }, original)).toBe('locked');
		expect(await drafts.list()).toEqual([]);
		await expect(drafts.remove(original.id)).rejects.toMatchObject({ code: 'WRONG_DRAFT_KIND' });
		await Promise.all([first, second].map((session, i) => results[i].status === 'rejected' && session.discard()));
		const resumed = open(original);
		resumed.change({ ...editable, thumbnailMediaId: SECOND_DRAFT }, true, true);
		const edit = await resumed.prepareSave();
		await expect(open(original).discard()).rejects.toMatchObject({ code: 'GARDEN_DRAFT_CONFLICT' });
		await expect(gardens.update(garden.id, { name: 'Conflict' }, { ...edit, draft: original }))
			.rejects.toMatchObject({ code: 'GARDEN_DRAFT_CONFLICT' });
		await expect(gardens.update(garden.id, { thumbnailMediaId: SECOND_DRAFT }, edit))
			.rejects.toMatchObject({ code: 'MISSING_MEDIA_REFERENCE' });
		expect(await read()).toEqual(edit.draft);
		expect(await gardens.getById(garden.id)).toEqual(garden);
		resumed.change(editable, true, true);
		await gardens.update(garden.id, { notes: editable.notes }, await resumed.prepareSave());
		expect(await read()).toBeNull();
		expect((await gardens.getById(garden.id)).notes).toBe('Pending');
	});

	it('clears reverted and cancelled drafts, protects independent changes and cleans up on deletion', async () => {
		const garden = await gardens.create({ name: 'Original', locationId: DEFAULT_LOCATION_ID });
		const { status, isClosed, saveAsTemplate, ...editable } = fields({ notes: '', name: '' });
		const session = createGardenEditSession({
			repository: storage.repositories.gardens, garden, initialDraft: null, onStatus: vi.fn(),
		});
		const read = () => storage.repositories.drafts.getForSubject('garden', garden.id);
		session.change(editable, true);
		await session.checkpoint();
		expect((await read()).fields.name).toBe('');
		session.change(editable, false);
		await session.checkpoint();
		expect(await read()).toBeNull();
		session.change(editable, true);
		await session.checkpoint();
		await session.discard();
		expect(await read()).toBeNull();
		expect(await gardens.getById(garden.id)).toEqual(garden);
		session.change(editable, true);
		const edit = await session.prepareSave();
		await gardens.update(garden.id, { name: 'Independent' });
		expect(gardenEditRecovery(await gardens.getById(garden.id), await read())).toBe('conflict');
		await expect(gardens.update(garden.id, { name: 'Stale' }, edit))
			.rejects.toMatchObject({ code: 'GARDEN_EDIT_CONFLICT' });
		expect(await read()).toEqual(edit.draft);
		await gardens.removePermanently(garden.id);
		expect(await read()).toBeNull();
	});

	it('keeps Note and Garden contracts isolated in the shared store', async () => {
		await notes.save({ id: NOTE_DRAFT, text: 'Note work', gardenId: null });
		const gardenDraft = await drafts.create();

		expect((await notes.list()).map(({ id }) => id)).toEqual([NOTE_DRAFT]);
		expect((await drafts.list()).map(({ id }) => id)).toEqual([FIRST_DRAFT]);
		await expect(drafts.getById(NOTE_DRAFT)).rejects.toMatchObject({ code: 'WRONG_DRAFT_KIND' });
		await expect(notes.getById(FIRST_DRAFT)).rejects.toMatchObject({ code: 'WRONG_DRAFT_KIND' });
		await expect(notes.save({ id: FIRST_DRAFT, text: 'Must not overwrite', gardenId: null }))
			.rejects.toMatchObject({ code: 'WRONG_DRAFT_KIND' });
		await expect(notes.remove(FIRST_DRAFT)).rejects.toMatchObject({ code: 'WRONG_DRAFT_KIND' });
		expect(await drafts.getById(FIRST_DRAFT)).toEqual(gardenDraft);
	});

	it('keeps pristine snapshots in memory, then creates and updates exactly one draft', async () => {
		const initialFields = copyGardenDraftFields(EMPTY_GARDEN_DRAFT_FIELDS);
		const persistence = createGardenDraftPersistence({
			drafts, initialFields, preferredEditor: 'advanced', currentStepId: null,
		});

		expect(await persistence.persist(initialFields)).toBeNull();
		expect(await drafts.list()).toEqual([]);

		const created = await persistence.persist({ ...initialFields, name: 'First change' });
		const updated = await persistence.persist({ ...initialFields, name: 'Later change' });
		expect(updated.id).toBe(created.id);
		expect(await drafts.list()).toHaveLength(1);
		expect((await drafts.getById(created.id)).fields.name).toBe('Later change');

		await persistence.persist({ ...initialFields, startDate: 'temporarily invalid' });
		expect((await drafts.getById(created.id)).fields.startDate).toBe('temporarily invalid');
		await persistence.persist(initialFields);
		expect(await drafts.getById(created.id)).toMatchObject({
			id: created.id, preferredEditor: 'advanced', fields: { name: '' },
		});
	});

	it('does not establish a Wizard draft for step navigation without Garden data changes', async () => {
		const initialFields = copyGardenDraftFields(EMPTY_GARDEN_DRAFT_FIELDS);
		const persistence = createGardenDraftPersistence({
			drafts, initialFields, preferredEditor: 'wizard', currentStepId: 'identity',
		});
		expect(await persistence.persist(initialFields, { currentStepId: 'details' })).toBeNull();
		expect(await persistence.persist(initialFields, { currentStepId: 'types' })).toBeNull();
		expect(await drafts.list()).toEqual([]);
	});

	it('persists Quick Start editor metadata and keeps its hidden defaults recoverable', async () => {
		const initialFields = { ...copyGardenDraftFields(EMPTY_GARDEN_DRAFT_FIELDS), typeIds: ['in-ground'] };
		const persistence = createGardenDraftPersistence({
			drafts, initialFields, preferredEditor: 'quickstart', currentStepId: null,
		});
		expect(await persistence.persist(initialFields)).toBeNull();
		expect(await drafts.list()).toEqual([]);
		const created = await persistence.persist({ ...initialFields, icon: 'flower1', color: '#287D46' });

		expect(await drafts.getById(created.id)).toMatchObject({
			preferredEditor: 'quickstart', currentStepId: null,
			fields: { icon: 'flower1', color: '#287D46', locationId: DEFAULT_LOCATION_ID, typeIds: ['in-ground'] },
		});
	});

	it('retries a failed first autosave without creating duplicate drafts', async () => {
		const create = vi.fn()
			.mockRejectedValueOnce(new Error('temporary create failure'))
			.mockImplementationOnce((input) => drafts.create(input));
		const established = vi.fn();
		const persistence = createGardenDraftPersistence({
			drafts: { ...drafts, create },
			initialFields: EMPTY_GARDEN_DRAFT_FIELDS,
			preferredEditor: 'advanced',
			currentStepId: null,
			onEstablished: established,
		});
		const autosave = createDraftAutosave({
			write: (snapshot) => persistence.persist(snapshot),
			onStatus() {},
		});

		autosave.schedule(fields({ name: 'Retry first save' }));
		await autosave.flush();
		expect(await drafts.list()).toEqual([]);
		await autosave.flush();

		expect(create).toHaveBeenCalledTimes(2);
		expect(established).toHaveBeenCalledOnce();
		expect(await drafts.list()).toHaveLength(1);
		expect((await drafts.list())[0]).toMatchObject({ fields: { name: 'Retry first save' } });
	});

	it('retries a failed established-draft autosave without another edit', async () => {
		const existing = await drafts.create({ initialFields: fields({ name: 'Original' }) });
		const save = vi.fn()
			.mockRejectedValueOnce(new Error('temporary update failure'))
			.mockImplementationOnce((input) => drafts.save(input));
		const persistence = createGardenDraftPersistence({
			drafts: { ...drafts, save },
			initialDraft: existing,
			preferredEditor: 'wizard',
			currentStepId: 'identity',
		});
		const autosave = createDraftAutosave({
			write: (snapshot) => persistence.persist(snapshot),
			onStatus() {},
		});

		autosave.schedule(fields({ name: 'Updated after retry' }));
		await autosave.flush();
		expect(await drafts.getById(existing.id)).toEqual(existing);
		await autosave.flush();

		expect(save).toHaveBeenCalledTimes(2);
		expect(await drafts.getById(existing.id)).toMatchObject({
			id: existing.id,
			fields: { name: 'Updated after retry' },
		});
	});

	it('atomically consumes a Quick Start draft on success and preserves it on validation failure', async () => {
		const quickStart = await drafts.create({
			preferredEditor: 'quickstart',
			currentStepId: null,
			initialFields: fields({ name: 'Quick Garden', typeIds: ['in-ground'] }),
		});
		const invalidInput = gardenInputFromDraftFields({ ...quickStart.fields, status: 'archived' });
		await expect(gardens.createFromDraft(invalidInput, quickStart.id))
			.rejects.toMatchObject({ code: 'INVALID_GARDEN_STATUS' });
		expect(await drafts.getById(quickStart.id)).toEqual(quickStart);

		const created = await gardens.createFromDraft(gardenInputFromDraftFields(quickStart.fields), quickStart.id);
		expect(created).not.toHaveProperty('preferredEditor');
		expect(created).not.toHaveProperty('currentStepId');
		expect(await drafts.getById(quickStart.id)).toBeNull();
	});

	it('waits for an in-flight first save before discarding and cannot recreate the draft', async () => {
		let release;
		let markStarted;
		const gate = new Promise((resolve) => { release = resolve; });
		const started = new Promise((resolve) => { markStarted = resolve; });
		const slowDrafts = {
			...drafts,
			create: vi.fn(async (input) => { markStarted(); await gate; return drafts.create(input); }),
		};
		const initialFields = copyGardenDraftFields(EMPTY_GARDEN_DRAFT_FIELDS);
		const persistence = createGardenDraftPersistence({
			drafts: slowDrafts, initialFields, preferredEditor: 'wizard', currentStepId: 'identity',
		});
		const pending = persistence.persist({ ...initialFields, name: 'Pending' });
		await started;
		const discarded = persistence.discard();
		release();

		await pending;
		expect(await discarded).toBe(true);
		expect(await drafts.list()).toEqual([]);
		expect(await persistence.persist({ ...initialFields, name: 'Too late' })).toBeTruthy();
		expect(await drafts.list()).toEqual([]);
	});

	it('recovers after a failed discard, persists later edits, and permits discard retry', async () => {
		const existing = await drafts.create({
			preferredEditor: 'advanced',
			initialFields: fields({ name: 'Before discard' }),
		});
		const remove = vi.fn()
			.mockRejectedValueOnce(new Error('simulated delete failure'))
			.mockImplementationOnce((id) => drafts.remove(id));
		const persistence = createGardenDraftPersistence({
			drafts: { ...drafts, remove },
			initialDraft: existing,
			preferredEditor: 'advanced',
			currentStepId: null,
		});

		await expect(persistence.discard()).rejects.toThrow('simulated delete failure');
		expect(await drafts.getById(existing.id)).toEqual(existing);

		await persistence.persist(fields({ name: 'After failed discard' }));
		expect(await drafts.getById(existing.id)).toMatchObject({
			fields: { name: 'After failed discard' },
		});

		await expect(persistence.discard()).resolves.toBe(true);
		expect(await drafts.getById(existing.id)).toBeNull();
		await persistence.persist(fields({ name: 'Late write' }));
		expect(await drafts.getById(existing.id)).toBeNull();
	});

	it('queues edits made during a failed discard and saves them after deletion fails', async () => {
		const existing = await drafts.create({ initialFields: fields({ name: 'Original' }) });
		let rejectRemove;
		const remove = vi.fn(() => new Promise((resolve, reject) => { rejectRemove = reject; }));
		const wrappedDrafts = { ...drafts, remove };
		const persistence = createGardenDraftPersistence({
			drafts: wrappedDrafts,
			initialDraft: existing,
			preferredEditor: 'wizard',
			currentStepId: 'identity',
		});

		const discarding = persistence.discard();
		await vi.waitFor(() => expect(remove).toHaveBeenCalledOnce());
		const editing = persistence.persist(fields({ name: 'Typed during discard' }));
		rejectRemove(new Error('delete failed'));
		await expect(discarding).rejects.toThrow('delete failed');
		await editing;

		expect(await drafts.getById(existing.id)).toMatchObject({
			fields: { name: 'Typed during discard' },
		});
	});

	it('restores multiple independent structured drafts and returns defensive copies', async () => {
		await drafts.create();
		const first = await drafts.save({ id: FIRST_DRAFT, fields: fields({ typeIds: ['outdoor'] }) });
		const secondService = createGardenDraftsService(storage.repositories.drafts, {
			now: () => UPDATED, randomUUID: () => SECOND_DRAFT,
		});
		await secondService.create();
		const second = await secondService.save({ id: SECOND_DRAFT, fields: fields({ name: '', typeIds: ['container'] }) });
		first.fields.typeIds.push('indoor');
		const listed = await drafts.list();
		listed[0].fields.typeIds.push('greenhouse');
		storage.close();
		storage = await initializeDexieStorage({ dependencies });
		drafts = createGardenDraftsService(storage.repositories.drafts);

		expect(await drafts.getById(FIRST_DRAFT)).toMatchObject({ fields: { typeIds: ['outdoor'] } });
		expect(await drafts.getById(SECOND_DRAFT)).toEqual(second);
		expect(await drafts.list()).toHaveLength(2);
	});

	it('round-trips identity, Advanced lifecycle, dates, and finalization choice across draft recovery', async () => {
		await drafts.create();
		const durableFields = fields({
			icon: 'flower1', color: '#287D46', status: 'archived', isClosed: true,
			startDate: '2027-03-10', endDate: '2027-10-20', saveAsTemplate: true,
		});
		await drafts.save({ id: FIRST_DRAFT, fields: durableFields, currentStepId: 'options' });
		storage.close();
		storage = await initializeDexieStorage({ dependencies });
		drafts = createGardenDraftsService(storage.repositories.drafts);

		expect(await drafts.getById(FIRST_DRAFT)).toMatchObject({
			currentStepId: 'options',
			fields: durableFields,
		});
	});

	it('persists Garden-only editor context and preserves it through field-only saves and reopen', async () => {
		const created = await drafts.create({ preferredEditor: 'advanced' });
		expect(created).toMatchObject({ sourceTemplateId: null, preferredEditor: 'advanced', currentStepId: null });
		await drafts.save({
			id: created.id,
			fields: fields({ name: 'Template fields' }),
			sourceTemplateId: SOURCE_TEMPLATE,
			preferredEditor: 'advanced',
			currentStepId: null,
		});
		await drafts.save({ id: created.id, fields: fields({ name: 'Gardener edit' }) });

		storage.close();
		storage = await initializeDexieStorage({ dependencies });
		drafts = createGardenDraftsService(storage.repositories.drafts);
		expect(await drafts.getById(created.id)).toMatchObject({
			fields: { name: 'Gardener edit' },
			sourceTemplateId: SOURCE_TEMPLATE,
			preferredEditor: 'advanced',
			currentStepId: null,
		});
		const cleared = await drafts.save({
			id: created.id,
			fields: fields({ name: 'Gardener edit' }),
			sourceTemplateId: null,
		});
		expect(cleared).toMatchObject({
			sourceTemplateId: null,
			preferredEditor: 'advanced',
			currentStepId: null,
		});
	});

	it('rejects new Garden records missing either required context property', async () => {
		const record = {
			id: SECOND_DRAFT,
			kind: 'garden',
			subjectId: null,
			isNew: true,
			fields: fields(),
			sourceTemplateId: null,
			preferredEditor: 'wizard',
			currentStepId: 'identity',
			createdAt: CREATED,
			updatedAt: CREATED,
		};
		const raw = createGardenDatabase(storage.databaseName, dependencies);
		await raw.open();
		try {
			for (const missingField of ['sourceTemplateId', 'preferredEditor', 'currentStepId']) {
				const incomplete = { ...record };
				delete incomplete[missingField];
				await expect(storage.repositories.drafts.add(incomplete))
					.rejects.toMatchObject({ code: 'INVALID_GARDEN_DRAFT_CONTEXT', field: missingField });
				await raw.table('drafts').put(incomplete);
				await expect(drafts.getById(incomplete.id))
					.rejects.toMatchObject({ code: 'INVALID_GARDEN_DRAFT_CONTEXT', field: missingField });
				await raw.table('drafts').delete(incomplete.id);
			}
		} finally {
			raw.close();
		}
	});

	it('keeps Note draft records separate from Garden draft context', async () => {
		const note = await notes.save({ id: NOTE_DRAFT, text: 'Note work', gardenId: null });
		expect(note).not.toHaveProperty('sourceTemplateId');
		expect(note).not.toHaveProperty('preferredEditor');
		await expect(storage.repositories.drafts.save({ ...note, preferredEditor: 'advanced' }))
			.rejects.toMatchObject({ code: 'UNSUPPORTED_DRAFT_FIELD', field: 'preferredEditor' });
	});

	it('validates Garden draft editor context without requiring a schema migration', async () => {
		await expect(drafts.create({ preferredEditor: 'grid' }))
			.rejects.toMatchObject({ code: 'INVALID_GARDEN_DRAFT_EDITOR', field: 'preferredEditor' });
		await drafts.create();
		await expect(drafts.save({ id: FIRST_DRAFT, fields: fields(), sourceTemplateId: 'not-a-uuid' }))
			.rejects.toMatchObject({ code: 'INVALID_RECORD_ID', field: 'sourceTemplateId' });
	});

	it('persists the current stable step through field saves and permits recoverable unknown IDs', async () => {
		const created = await drafts.create();
		expect(created.currentStepId).toBe('identity');
		await drafts.save({
			id: created.id,
			fields: fields({ name: 'At options' }),
			currentStepId: 'options',
		});
		const fieldOnly = await drafts.save({
			id: created.id,
			fields: fields({ name: 'Autosaved later' }),
		});
		expect(fieldOnly.currentStepId).toBe('options');

		const retired = await drafts.save({
			id: created.id,
			fields: fieldOnly.fields,
			currentStepId: 'retired-step',
		});
		expect(retired.currentStepId).toBe('retired-step');
		await expect(drafts.save({
			id: created.id,
			fields: retired.fields,
			currentStepId: '',
		})).rejects.toMatchObject({ code: 'INVALID_GARDEN_DRAFT_STEP', field: 'currentStepId' });
		await expect(drafts.save({
			id: created.id,
			fields: retired.fields,
			preferredEditor: 'advanced',
			currentStepId: 'options',
		})).rejects.toMatchObject({ code: 'INVALID_GARDEN_DRAFT_STEP', field: 'currentStepId' });
		await expect(drafts.save({
			id: created.id,
			fields: retired.fields,
			currentStepId: null,
		})).rejects.toMatchObject({ code: 'INVALID_GARDEN_DRAFT_STEP', field: 'currentStepId' });
	});

	it('discards only the selected Garden draft', async () => {
		await drafts.create();
		const secondDrafts = createGardenDraftsService(storage.repositories.drafts, {
			now: () => CREATED, randomUUID: () => SECOND_DRAFT,
		});
		const retained = await secondDrafts.create();
		await notes.save({ id: NOTE_DRAFT, text: 'Keep Note draft', gardenId: null });

		expect(await drafts.remove(FIRST_DRAFT)).toBe(true);
		expect(await drafts.getById(FIRST_DRAFT)).toBeNull();
		expect(await drafts.getById(SECOND_DRAFT)).toEqual(retained);
		expect((await notes.list()).map(({ id }) => id)).toEqual([NOTE_DRAFT]);
	});

	it('creates a Garden and consumes only its own draft atomically', async () => {
		await drafts.create();
		const draft = await drafts.save({
			id: FIRST_DRAFT,
			fields: fields({ name: '  Kitchen Garden  ', subtitle: ' South ', typeIds: ['indoor', 'container'] }),
		});
		await notes.save({ id: NOTE_DRAFT, text: 'Keep this Note draft', gardenId: null });
		const retainedService = createGardenDraftsService(storage.repositories.drafts, {
			now: () => CREATED, randomUUID: () => SECOND_DRAFT,
		});
		await retainedService.create();
		const retained = await retainedService.save({ id: SECOND_DRAFT, fields: fields({ name: 'Other' }) });

		const garden = await gardens.createFromDraft(gardenInputFromDraftFields(draft.fields), FIRST_DRAFT);
		expect(garden).toMatchObject({
			name: 'Kitchen Garden', subtitle: 'South', locationId: DEFAULT_LOCATION_ID,
			typeIds: ['indoor', 'container'], status: 'planned', isClosed: false,
			startDate: null, endDate: null, notes: null, icon: null, color: null,
			thumbnailMediaId: null, layoutMediaId: null,
		});
		expect(garden.id).not.toBe(FIRST_DRAFT);
		expect(garden).not.toHaveProperty('sourceTemplateId');
		expect(garden).not.toHaveProperty('preferredEditor');
		expect(await drafts.getById(FIRST_DRAFT)).toBeNull();
		expect(await drafts.getById(SECOND_DRAFT)).toEqual(retained);
		expect((await notes.list()).map(({ id }) => id)).toEqual([NOTE_DRAFT]);
	});

	it('atomically creates a Garden and a separately named Template before consuming the draft', async () => {
		await drafts.create();
		const saved = await drafts.save({
			id: FIRST_DRAFT,
			fields: fields({ name: 'Kitchen Garden', description: 'Sunny beds', typeIds: ['container'] }),
		});
		const result = await gardens.createFromDraftWithTemplate(
			gardenInputFromDraftFields(saved.fields), FIRST_DRAFT, '  Kitchen Plan  ',
		);
		const templates = createGardenTemplatesService(storage.repositories.gardenTemplates);

		expect(result.garden).toMatchObject({ name: 'Kitchen Garden', description: 'Sunny beds' });
		expect(result.template).toMatchObject({
			name: 'Kitchen Plan',
			configuration: { name: 'Kitchen Garden', description: 'Sunny beds', typeIds: ['container'] },
		});
		expect(await templates.list()).toEqual([result.template]);
		expect(await drafts.getById(FIRST_DRAFT)).toBeNull();
	});

	it('atomically creates an Advanced historical Garden with its Template', async () => {
		await drafts.create();
		const saved = await drafts.save({
			id: FIRST_DRAFT,
			fields: fields({
				name: 'Archived Kitchen Garden', description: 'Historical setup',
				status: 'archived', isClosed: true, typeIds: ['container'],
			}),
		});
		const result = await gardens.advanced.createFromDraftWithTemplate(
			gardenInputFromDraftFields(saved.fields), FIRST_DRAFT, 'Archived Kitchen Plan',
		);
		const templates = createGardenTemplatesService(storage.repositories.gardenTemplates);

		expect(result.garden).toMatchObject({ status: 'archived', isClosed: true });
		expect(result.template).toMatchObject({ name: 'Archived Kitchen Plan' });
		expect(await templates.list()).toEqual([result.template]);
		expect(await drafts.getById(FIRST_DRAFT)).toBeNull();
	});

	it('rolls back Garden creation and retains the draft when coordinated Template persistence fails', async () => {
		await drafts.create();
		const saved = await drafts.save({
			id: FIRST_DRAFT,
			fields: fields({ status: 'completed', isClosed: true }),
		});
		const failTemplate = vi.fn(() => { throw new Error('simulated Template failure'); });
		const hooked = await initializeDexieStorage({
			dependencies,
			openGarden: async () => {
				const database = createGardenDatabase(storage.databaseName, dependencies);
				await database.open();
				database.table('gardenTemplates').hook('creating', failTemplate);
				return database;
			},
		});
		try {
			const hookedGardens = createGardensService(hooked.repositories.gardens, { now: () => UPDATED });
			await expect(hookedGardens.advanced.createFromDraftWithTemplate(
				gardenInputFromDraftFields(saved.fields), FIRST_DRAFT, 'Tomato Plan',
			)).rejects.toMatchObject({ code: 'STORAGE_OPERATION_FAILED' });
			expect(failTemplate).toHaveBeenCalledOnce();
			expect(await gardens.list()).toEqual([]);
			expect(await drafts.getById(FIRST_DRAFT)).toEqual(saved);
		} finally {
			hooked.close();
		}
	});

	it('preserves invalid drafts and rejects wrong-kind or repeated finalization', async () => {
		await drafts.create();
		const blank = await drafts.save({ id: FIRST_DRAFT, fields: fields({ name: '  ' }) });
		await expect(gardens.createFromDraft(gardenInputFromDraftFields(blank.fields), FIRST_DRAFT))
			.rejects.toMatchObject({ code: 'INVALID_GARDEN_NAME' });
		expect(await drafts.getById(FIRST_DRAFT)).toEqual(blank);
		await notes.save({ id: NOTE_DRAFT, text: 'Not a Garden draft', gardenId: null });
		await expect(gardens.createFromDraft(gardenInputFromDraftFields(fields()), NOTE_DRAFT))
			.rejects.toMatchObject({ code: 'WRONG_DRAFT_KIND' });

		const valid = await drafts.save({ id: FIRST_DRAFT, fields: fields() });
		await gardens.createFromDraft(gardenInputFromDraftFields(valid.fields), FIRST_DRAFT);
		await expect(gardens.createFromDraft(gardenInputFromDraftFields(valid.fields), FIRST_DRAFT))
			.rejects.toMatchObject({ code: 'GARDEN_DRAFT_NOT_FOUND' });
		expect(await gardens.list()).toHaveLength(1);
	});

	it('retains the draft when Advanced lifecycle validation fails', async () => {
		await drafts.create({ preferredEditor: 'advanced' });
		const saved = await drafts.save({
			id: FIRST_DRAFT,
			fields: fields({ status: 'archived', isClosed: false }),
		});

		await expect(gardens.advanced.createFromDraft(
			gardenInputFromDraftFields(saved.fields), FIRST_DRAFT,
		)).rejects.toMatchObject({ code: 'INVALID_GARDEN_LIFECYCLE' });
		expect(await drafts.getById(FIRST_DRAFT)).toEqual(saved);
		expect(await gardens.list()).toEqual([]);
	});

	it('rejects invalid dates while retaining the correctable draft', async () => {
		await drafts.create();
		const draft = await drafts.getById(FIRST_DRAFT);
		for (const invalid of [
			fields({ startDate: '2026-02-29' }),
			fields({ startDate: '2026-03-02', endDate: '2026-03-01' }),
		]) {
			await expect(gardens.createFromDraft(gardenInputFromDraftFields(invalid), FIRST_DRAFT))
				.rejects.toBeInstanceOf(Error);
			expect(await drafts.getById(FIRST_DRAFT)).toEqual(draft);
		}
		expect(await gardens.list()).toEqual([]);
	});

	it('supports renamed Default and custom Locations, optional types, and duplicate names', async () => {
		const locations = createLocationsService(storage.repositories.locations, { now: () => CREATED });
		await locations.update(DEFAULT_LOCATION_ID, { name: 'Home Farm' });
		const custom = await locations.create({ name: 'Community Garden' });
		await drafts.create();
		const firstFields = fields({ name: 'Same Name', typeIds: [] });
		await drafts.save({ id: FIRST_DRAFT, fields: firstFields });
		const first = await gardens.createFromDraft(gardenInputFromDraftFields(firstFields), FIRST_DRAFT);

		const secondDrafts = createGardenDraftsService(storage.repositories.drafts, {
			now: () => CREATED, randomUUID: () => SECOND_DRAFT,
		});
		await secondDrafts.create();
		const secondFields = fields({
			name: 'Same Name', locationId: custom.id, typeIds: ['outdoor', 'container'],
		});
		await secondDrafts.save({ id: SECOND_DRAFT, fields: secondFields });
		const second = await gardens.createFromDraft(gardenInputFromDraftFields(secondFields), SECOND_DRAFT);

		expect(first).toMatchObject({ locationId: DEFAULT_LOCATION_ID, typeIds: [] });
		expect(second).toMatchObject({ locationId: custom.id, typeIds: ['outdoor', 'container'] });
		expect(second.id).not.toBe(first.id);
	});

	it('serializes concurrent finalization so only one Garden is created', async () => {
		await drafts.create();
		const draft = await drafts.save({ id: FIRST_DRAFT, fields: fields() });
		const results = await Promise.allSettled([
			gardens.createFromDraft(gardenInputFromDraftFields(draft.fields), FIRST_DRAFT),
			gardens.createFromDraft(gardenInputFromDraftFields(draft.fields), FIRST_DRAFT),
		]);
		expect(results.filter(({ status }) => status === 'fulfilled')).toHaveLength(1);
		expect(results.filter(({ status }) => status === 'rejected')).toHaveLength(1);
		expect(await gardens.list()).toHaveLength(1);
	});

	it('rolls back the Garden insert when draft cleanup fails', async () => {
		await drafts.create();
		const draft = await drafts.save({ id: FIRST_DRAFT, fields: fields() });
		const failDelete = vi.fn(() => { throw new Error('simulated draft deletion failure'); });
		const hooked = await initializeDexieStorage({
			dependencies,
			openGarden: async () => {
				const database = createGardenDatabase(storage.databaseName, dependencies);
				await database.open();
				database.table('drafts').hook('deleting', failDelete);
				return database;
			},
		});
		try {
			const hookedGardens = createGardensService(hooked.repositories.gardens, { now: () => UPDATED });
			await expect(hookedGardens.createFromDraft(gardenInputFromDraftFields(draft.fields), FIRST_DRAFT))
				.rejects.toMatchObject({ code: 'STORAGE_OPERATION_FAILED' });
			expect(failDelete).toHaveBeenCalledOnce();
			expect(await gardens.list()).toEqual([]);
			expect(await drafts.getById(FIRST_DRAFT)).toEqual(draft);
		} finally {
			hooked.close();
		}
	});

	it('waits out an autosave before finalization so it cannot recreate a consumed draft', async () => {
		await drafts.create();
		await drafts.save({ id: FIRST_DRAFT, fields: fields({ name: 'Original' }) });
		let release;
		const blocked = new Promise((resolve) => { release = resolve; });
		const write = vi.fn(async (value) => {
			await blocked;
			await drafts.save({ id: FIRST_DRAFT, fields: value, createdAt: CREATED });
		});
		const autosave = createDraftAutosave({ write, onStatus() {} });
		autosave.schedule(fields({ name: 'Older pending value' }));
		const flushing = autosave.flush();
		await vi.waitFor(() => expect(write).toHaveBeenCalledOnce());
		const stopping = autosave.stop();
		release();
		await flushing;
		await stopping;
		const latest = fields({ name: 'Final value' });
		await drafts.save({ id: FIRST_DRAFT, fields: latest, createdAt: CREATED });
		await gardens.createFromDraft(gardenInputFromDraftFields(latest), FIRST_DRAFT);
		await Promise.resolve();

		expect(await drafts.getById(FIRST_DRAFT)).toBeNull();
		await expect(drafts.save({ id: FIRST_DRAFT, fields: fields({ name: 'Stale write' }), createdAt: CREATED }))
			.rejects.toMatchObject({ code: 'DRAFT_NOT_FOUND' });
		expect(await gardens.list()).toHaveLength(1);
	});
});
