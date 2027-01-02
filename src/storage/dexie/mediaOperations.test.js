import { EMPTY_GARDEN_DRAFT_FIELDS, createGardenDraftsService, gardenInputFromDraftFields } from '../../services/gardenDrafts.js';
import { operations } from '../../services/operations.js';
import { IDBFactory, IDBKeyRange, IDBObjectStore } from 'fake-indexeddb';
import { afterEach, beforeEach, expect, it, vi } from 'vitest';
import { createGardensService } from '../../services/gardens.js';
import { exportBackup } from '../../services/backup/export.js';
import { createBackupStaging } from '../backupStaging.js';
import { createPhotoMetadata, hashDisplayBlob } from '../mediaValidation.js';
import { DEFAULT_LOCATION_ID } from '../locationValidation.js';
import { openExisting } from './databaseLifecycle.js';
import { initializeDexieStorage } from './initializeDexieStorage.js';
import { lockManager } from './testLockManager.js';

const timestamp = '2026-12-01T00:00:00.000Z';
const webp = text => new Blob([text], { type: 'image/webp' });
const uuid = () => crypto.randomUUID();
let dependencies, session, control, garden, images, input, id;
const start = () => initializeDexieStorage({ dependencies });
const save = () => session.media.savePrepared(input);
const remove = () => session.media.deletePermanently(id, { authorized: true });
const photo = () => garden.table('media').get(id);
const pair = () => images.table('mediaData').get(id);
const links = () => garden.table('gardenMedia').toArray();
const report = () => session.media.reconcile();

async function prepared() {
	const displayBlob = webp('display');
	const fields = { id: uuid(), importedAt: timestamp, originalFilename: 'flower.jpg', photoDate: '2026-11-15' };
	return {
		metadata: createPhotoMetadata({
			...fields, createdAt: timestamp, updatedAt: timestamp, title: 'November',
			photoDateSource: 'exif', photoTime: '23:45:00', contentHash: await hashDisplayBlob(displayBlob),
		}),
		pair: { ...fields, collectionId: session.collectionId, displayBlob, thumbBlob: webp('thumb') },
		associations: [],
	};
}

async function link() {
	const row = await createGardensService(session.repositories.gardens).create({
		name: 'Garden', locationId: DEFAULT_LOCATION_ID, typeIds: ['other'],
	});
	const association = { id: uuid(), gardenId: row.id, mediaId: id, createdAt: timestamp };
	input.associations.push(association);
	return association;
}

function failWrite(store, method) {
	const original = IDBObjectStore.prototype[method];
	return vi.spyOn(IDBObjectStore.prototype, method).mockImplementation(function (...args) {
		if (this.name === store) throw new DOMException('Simulated full disk', 'QuotaExceededError');
		return original.apply(this, args);
	});
}

beforeEach(async () => {
	dependencies = { indexedDB: new IDBFactory(), IDBKeyRange, locks: lockManager() };
	session = await start();
	control = await openExisting('solace-config', dependencies);
	garden = await openExisting(session.databaseName, dependencies);
	images = await openExisting(session.mediaDatabaseName, dependencies);
	input = await prepared();
	id = input.metadata.id;
});

afterEach(() => {
	vi.restoreAllMocks();
	session.close?.();
	control.close();
	garden.close();
	images.close();
});

it('saves prepared data with stable links and tags and accepts an identical retry without writes', async () => {
	const association = await link();
	const tag = { id: uuid(), name: 'First', color: '#112233', isSystem: false, createdAt: timestamp, updatedAt: timestamp };
	await garden.table('tags').add(tag);
	input.metadata.tagIds.push(tag.id);
	const pending = save();
	input.metadata.title = 'Later caller edit';
	await expect(pending).resolves.toEqual({ id, status: 'saved' });
	input.metadata.title = 'November';
	expect(await photo()).toEqual(input.metadata);
	expect(await links()).toEqual([association]);
	expect(await (await pair()).thumbBlob.text()).toBe('thumb');
	const add = vi.spyOn(IDBObjectStore.prototype, 'add');
	const put = vi.spyOn(IDBObjectStore.prototype, 'put');
	expect(await save()).toEqual({ id, status: 'unchanged' });
	expect(add).not.toHaveBeenCalled();
	expect(put).not.toHaveBeenCalled();
});

it.each(['wrong hash', 'foreign pair', 'pair ID', 'date', 'missing tag', 'missing Garden', 'wrong link', 'duplicate link'])(
	'rejects %s before committing a binary pair', async fault => {
		if (fault === 'wrong hash') input.metadata.contentHash = '0'.repeat(64);
		if (fault === 'foreign pair') input.pair.collectionId = uuid();
		if (fault === 'pair ID') input.pair.id = uuid();
		if (fault === 'date') input.pair.photoDate = '2026-11-16';
		if (fault === 'missing tag') input.metadata.tagIds = [uuid()];
		if (fault === 'missing Garden') (await link()).gardenId = uuid();
		if (fault === 'wrong link') (await link()).mediaId = uuid();
		if (fault === 'duplicate link') input.associations.push({ ...await link(), id: uuid() });
		await expect(save()).rejects.toThrow();
		expect(await pair()).toBeUndefined();
		expect(await photo()).toBeUndefined();
		expect(await links()).toEqual([]);
	});

it('never writes metadata after a failed binary commit', async () => {
	failWrite('mediaData', 'add');
	await expect(save()).rejects.toThrow();
	expect(await pair()).toBeUndefined();
	expect(await photo()).toBeUndefined();
});

it('rolls back metadata and all links on association failure, then resumes from the retained pair', async () => {
	const association = await link();
	const failure = failWrite('gardenMedia', 'add');
	await expect(save()).rejects.toMatchObject({ code: 'MEDIA_SAVE_INCOMPLETE', id, cause: expect.any(Error) });
	expect(operations.state.value.at(-1)).toMatchObject({ status: 'failed', error: 'incomplete' });
	failure.mockRestore();
	expect(await links()).toEqual([]);
	expect(await photo()).toBeUndefined();
	expect(await report()).toEqual({ status: 'ready', items: [{ id, status: 'unassociated' }] });
	session = await session.restart();
	expect(await save()).toEqual({ status: 'resumed', id });
	expect(await links()).toEqual([association]);
	expect(await images.table('mediaData').count()).toBe(1);
});

it.each(['displayBlob', 'thumbBlob', 'originalFilename', 'collectionId'])(
	'preserves an existing pair with conflicting %s', async field => {
		const value = field.endsWith('Blob') ? webp('other') : uuid();
		await images.table('mediaData').add({ ...input.pair, [field]: value });
		await expect(save()).rejects.toThrow();
		expect(await photo()).toBeUndefined();
		const stored = (await pair())[field];
		if (value instanceof Blob) expect(await stored.text()).toBe('other');
		else expect(stored).toBe(value);
	});

it('rejects metadata conflicts, missing binaries and changes to completed associations', async () => {
	const association = await link();
	await save();
	input.metadata.title = 'Altered';
	await expect(save()).rejects.toMatchObject({ code: 'MEDIA_CONFLICT' });
	input.metadata.title = 'November';
	await garden.table('gardenMedia').delete(association.id);
	await expect(save()).rejects.toMatchObject({ code: 'MEDIA_CONFLICT' });
	expect(await links()).toEqual([]);
	input.associations = [];
	await images.table('mediaData').delete(id);
	await expect(save()).rejects.toMatchObject({ code: 'MEDIA_CONFLICT' });
	expect(await pair()).toBeUndefined();
});

const gardenFields = { name: 'Garden', locationId: DEFAULT_LOCATION_ID };
const gardenService = () => createGardensService(session.repositories.gardens);
it('reads only requested photo entries once, even without their binaries', async () => {
	await save();
	await session.media.savePrepared(await prepared());
	await images.table('mediaData').delete(id);
	expect(await session.media.listPhotoEntries([])).toEqual([]);
	expect(await session.media.listPhotoEntries([id, id])).toMatchObject([{ record: { id } }]);
});

it('shares photos across Gardens and preserves link identities on overlapping retries', async () => {
	await save();
	const other = await prepared();
	await session.media.savePrepared(other);
	const gardens = gardenService();
	const a = await gardens.create({ ...gardenFields, thumbnailMediaId: id });
	const b = await gardens.create(gardenFields);
	const ids = [a.id, b.id];
	const photos = [id, other.metadata.id];
	expect(await gardens.associatePhotos([...ids, a.id], [...photos, id])).toBe(3);
	const before = await links();
	expect(before).toHaveLength(4);
	expect(await gardens.associatePhotos(ids, photos)).toBe(0);
	await gardens.update(b.id, { thumbnailMediaId: id });
	expect(await links()).toEqual(before);
	expect(await gardens.listPhotoAssociations(ids)).toEqual(expect.arrayContaining(before));
	expect((await gardens.listGardenAssociations([id])).map(link => link.gardenId).sort()).toEqual(ids.sort());
	expect(await gardens.getById(a.id)).toEqual(a);
	await gardens.removePermanently(a.id);
	expect(await links()).toEqual(before.filter(link => link.gardenId === b.id));
	expect(await photo()).toEqual(input.metadata);
	expect(await pair()).toBeDefined();
});

it.each(['completed', 'archived'])('blocks links to locked %s Gardens through both write paths', async status => {
	const gardens = gardenService();
	const locked = await gardens.advanced.create({ ...gardenFields, status, isClosed: true });
	const open = await gardens.create(gardenFields);
	input.associations.push({ id: uuid(), gardenId: locked.id, mediaId: id, createdAt: timestamp });
	await expect(save()).rejects.toMatchObject({ code: 'GARDEN_READ_ONLY' });
	input.associations = [];
	await save();
	await expect(gardens.associatePhotos([open.id, locked.id], [id])).rejects.toMatchObject({ code: 'GARDEN_READ_ONLY' });
	expect(await links()).toEqual([]);
});

it('rejects missing, deleted and foreign references atomically', async () => {
	await save();
	const gardens = gardenService();
	const row = await gardens.create(gardenFields);
	await expect(gardens.associatePhotos([row.id, uuid()], [id])).rejects.toMatchObject({ code: 'MISSING_GARDEN_ASSOCIATION' });
	await expect(gardens.associatePhotos([row.id], [id, uuid()])).rejects.toMatchObject({ code: 'MISSING_MEDIA_REFERENCE' });
	await remove();
	await expect(gardens.update(row.id, { thumbnailMediaId: id })).rejects.toMatchObject({ code: 'MEDIA_DELETED' });
	await expect(gardens.associatePhotos([row.id], [id])).rejects.toMatchObject({ code: 'MEDIA_DELETED' });
	await garden.table('collection').toCollection().modify({ collectionId: uuid() });
	await expect(gardens.associatePhotos([row.id], [id])).rejects.toMatchObject({ code: 'COLLECTION_MISMATCH' });
	await expect(gardens.listPhotoAssociations([row.id])).rejects.toMatchObject({ code: 'COLLECTION_MISMATCH' });
	expect(await gardens.getById(row.id)).toEqual(row);
	expect(await links()).toEqual([]);
});

it('rolls back Garden creation and cover edits when a link cannot be stored', async () => {
	await save();
	const gardens = gardenService();
	const row = await gardens.create(gardenFields);
	failWrite('gardenMedia', 'add');
	await expect(gardens.create({ ...gardenFields, thumbnailMediaId: id })).rejects.toMatchObject({ code: 'STORAGE_OPERATION_FAILED' });
	await expect(gardens.update(row.id, { thumbnailMediaId: id })).rejects.toMatchObject({ code: 'STORAGE_OPERATION_FAILED' });
	expect(await gardens.list()).toEqual([row]);
	expect(await links()).toEqual([]);
});

it('links only committed covers and keeps both associations after replacement and removal', async () => {
	await save();
	const gardens = createGardensService(session.repositories.gardens);
	const drafts = createGardenDraftsService(session.repositories.drafts);
	const draft = await drafts.create();
	await drafts.save({ ...draft, fields: { ...draft.fields, name: 'New', thumbnailMediaId: id } });
	const resumed = await drafts.getById(draft.id);
	expect(await links()).toEqual([]);
	const row = await gardens.createFromDraft(gardenInputFromDraftFields(resumed.fields), draft.id);
	expect(row.thumbnailMediaId).toBe(id);
	expect(await links()).toMatchObject([{ gardenId: row.id, mediaId: id }]);
	const preview = await session.media.getThumbnail(id);
	expect(preview.status).toBe('available');
	expect(await preview.blob.text()).toBe('thumb');
	const replacement = await prepared();
	await session.media.savePrepared(replacement);
	await gardens.update(row.id, { name: 'Edited', thumbnailMediaId: replacement.metadata.id });
	expect(await gardens.getById(row.id)).toMatchObject({ name: 'Edited', thumbnailMediaId: replacement.metadata.id });
	await gardens.update(row.id, { thumbnailMediaId: null });
	expect((await gardens.getById(row.id)).thumbnailMediaId).toBeNull();
	expect((await session.media.getThumbnail(id)).status).toBe('available');
	expect((await session.media.getThumbnail(replacement.metadata.id)).status).toBe('available');
	expect((await gardens.listPhotoAssociations([row.id])).map(link => link.mediaId).sort())
		.toEqual([id, replacement.metadata.id].sort());
	await images.table('mediaData').delete(id);
	expect(await session.media.getThumbnail(id)).toEqual({ status: 'missing' });
});

it('requires authorization and keeps associations, direct references and the original tombstone on retry', async () => {
	const association = await link();
	await save();
	await garden.table('gardens').update(association.gardenId, { thumbnailMediaId: id });
	await expect(session.media.deletePermanently(id)).rejects.toMatchObject({ code: 'MEDIA_AUTHORIZATION_REQUIRED' });
	expect(await photo()).toEqual(input.metadata);
	const result = await remove();
	expect(result).toMatchObject({ id, status: 'deleted' });
	expect(await session.media.getThumbnail(id)).toEqual({ status: 'deleted' });
	expect(await photo()).toEqual({ ...input.metadata, status: 'deleted', deletedAt: result.deletedAt, updatedAt: result.deletedAt });
	expect(await links()).toEqual([association]);
	expect((await garden.table('gardens').get(association.gardenId)).thumbnailMediaId).toBe(id);
	expect(await pair()).toBeUndefined();
	expect(await remove()).toEqual(result);
	await expect(save()).rejects.toMatchObject({ code: 'MEDIA_DELETED' });
	expect(await pair()).toBeUndefined();
});

it('keeps the binary pair if the tombstone transaction fails', async () => {
	await save();
	failWrite('media', 'put');
	await expect(remove()).rejects.toThrow();
	expect(await photo()).toEqual(input.metadata);
	expect(await pair()).toBeDefined();
});

it('reports residual data after failed removal and permits only an authorized deletion retry', async () => {
	await save();
	const failure = failWrite('mediaData', 'delete');
	await expect(remove()).rejects.toMatchObject({ code: 'MEDIA_DELETE_INCOMPLETE', id });
	expect(operations.state.value.at(-1)).toMatchObject({ status: 'failed', error: 'incomplete' });
	failure.mockRestore();
	const tombstone = await photo();
	expect(tombstone.status).toBe('deleted');
	session = await session.restart();
	expect((await report()).items).toEqual([{ id, status: 'deleted-residual' }]);
	await expect(save()).rejects.toMatchObject({ code: 'MEDIA_DELETED' });
	expect(await pair()).toBeDefined();
	await remove();
	expect(await photo()).toEqual(tombstone);
	expect((await report()).items).toEqual([{ id, status: 'deleted' }]);
});

it.each(['foreign', 'corrupt'])('does not remove a %s binary pair even with deletion authorization', async fault => {
	await save();
	await images.table('mediaData').update(id, fault === 'foreign' ? { collectionId: uuid() } : { displayBlob: webp('different') });
	await expect(remove()).rejects.toMatchObject({ code: 'MEDIA_DELETE_INCOMPLETE' });
	expect(await pair()).toBeDefined();
	expect((await photo()).status).toBe('deleted');
});

it('never deletes an unassociated pair', async () => {
	await images.table('mediaData').add(input.pair);
	await expect(remove()).rejects.toMatchObject({ code: 'MEDIA_NOT_FOUND' });
	expect(await pair()).toBeDefined();
});

it.each(['main Garden', 'main Media', 'collection', 'registry', 'duplicate claim', 'Media identity', 'replaced identity', 'missing Media', 'closed'])(
	'fails closed on stale ownership (%s) for reads and both mutations', async fault => {
		await save();
		const another = await prepared();
		const config = control.table('configuration');
		const registry = control.table('collectionRegistry');
		if (fault === 'main Garden') await config.update('main', { activeDatabase: 'solace-garden-data-' + uuid() });
		if (fault === 'main Media') await config.update('main', { activeMediaDatabase: 'solace-media-data-' + uuid() });
		if (fault === 'collection') await garden.table('collection').update('main', { collectionId: uuid() });
		if (fault === 'registry') await registry.delete(session.collectionId);
		if (fault === 'duplicate claim') await registry.add({ collectionId: uuid(), gardenDatabase: null, mediaDatabase: images.name });
		if (fault === 'Media identity') await images.table('identity').update('main', { collectionId: uuid() });
		if (fault === 'replaced identity') await images.table('identity').update('main', { createdAt: '2000-01-01T00:00:00.000Z' });
		if (fault === 'missing Media') await images.delete();
		if (fault === 'closed') session.close();
		const inventory = await dependencies.indexedDB.databases();
		await expect(session.media.savePrepared(another)).rejects.toThrow();
		await expect(remove()).rejects.toThrow();
		expect(await report()).toMatchObject({ status: 'unavailable' });
		expect(await dependencies.indexedDB.databases()).toEqual(inventory);
		expect(await photo()).toEqual(input.metadata);
		expect(await garden.table('media').count()).toBe(1);
		if (fault !== 'missing Media') expect(await images.table('mediaData').count()).toBe(1);
	});

it.each([
	['valid', 'deleted-residual'],
	['corrupt display', 'invalid'],
	['foreign collection', 'invalid'],
	['empty thumbnail', 'invalid'],
])('verifies a %s residual pair without changing the tombstone or binaries', async (variant, status) => {
	const tombstone = { ...input.metadata, status: 'deleted', deletedAt: timestamp };
	if (variant === 'corrupt display') input.pair.displayBlob = webp('changed');
	if (variant === 'foreign collection') input.pair.collectionId = uuid();
	if (variant === 'empty thumbnail') input.pair.thumbBlob = webp('');
	await garden.table('media').add(tombstone);
	await images.table('mediaData').add(input.pair);

	expect(await report()).toEqual({ status: 'ready', items: [{ id, status }] });
	expect(await photo()).toEqual(tombstone);
	expect(await pair()).toEqual(input.pair);
});

it('reconciles on demand without writes, returning no binary data or foreign recovery candidates', async () => {
	const expected = [];
	for (const status of ['available', 'missing', 'invalid', 'deleted', 'deleted-residual', 'unassociated', 'foreign']) {
		const { metadata, pair } = await prepared();
		if (status.startsWith('deleted')) Object.assign(metadata, { status: 'deleted', deletedAt: timestamp });
		if (status === 'invalid') pair.displayBlob = webp('wrong hash');
		if (status === 'foreign') pair.collectionId = uuid();
		if (!['unassociated', 'foreign'].includes(status)) await garden.table('media').add(metadata);
		if (!['missing', 'deleted'].includes(status)) await images.table('mediaData').add(pair);
		expected.push({ id: pair.id, status: status === 'foreign' ? 'invalid' : status });
	}
	const bytes = vi.spyOn(Blob.prototype, 'arrayBuffer');
	const readKeys = vi.spyOn(IDBObjectStore.prototype, 'getAllKeys');
	session = await session.restart();
	expect(bytes).not.toHaveBeenCalled();
	expect(readKeys.mock.instances.some(store => store.name === 'mediaData')).toBe(false);
	const mutations = ['add', 'put', 'delete', 'clear'].map(method => vi.spyOn(IDBObjectStore.prototype, method));
	const result = await report();
	expect(result.status).toBe('ready');
	expect(result.items).toHaveLength(expected.length);
	expect(result.items).toEqual(expect.arrayContaining(expected));
	expect(bytes).toHaveBeenCalledTimes(3); // Active, hash mismatch and tombstoned residual.
	for (const spy of mutations) expect(spy).not.toHaveBeenCalled();
	expect((await report()).items).toEqual(result.items);
});

it('requires Web Locks for mutations but can inspect verified storage read-only without them', async () => {
	session.close();
	dependencies.locks = undefined;
	session = await start();
	await expect(save()).rejects.toMatchObject({ code: 'MEDIA_LOCKS_REQUIRED' });
	await expect(remove()).rejects.toMatchObject({ code: 'MEDIA_LOCKS_REQUIRED' });
	expect(await report()).toEqual({ status: 'ready', items: [] });
});

it('blocks photo changes throughout verified staging and rejects the old session after activation', async () => {
	const { blob } = await exportBackup({ source: session.backupSnapshotSource });
	const staging = createBackupStaging({ dependencies });
	const { marker } = await staging.prepare(blob);
	try {
		await expect(save()).rejects.toMatchObject({ code: 'MEDIA_UNAVAILABLE' });
		expect(await pair()).toBeUndefined();
		await session.activateRestore(marker, { authorized: true });
		await expect(save()).rejects.toMatchObject({ code: 'MEDIA_UNAVAILABLE' });
	} finally {
		staging.release(marker);
	}
	session = await session.restart();
	expect(session.recovery.status).toBe('accepted');
	expect(await save()).toMatchObject({ status: 'saved' });
});

it('excludes competing tabs, restore activation and staging while a deletion is verifying the stored display', async () => {
	await save();
	const other = await start();
	const entered = Promise.withResolvers();
	const release = Promise.withResolvers();
	const { blob } = await exportBackup({ source: session.backupSnapshotSource });
	const original = Blob.prototype.arrayBuffer;
	vi.spyOn(Blob.prototype, 'arrayBuffer').mockImplementationOnce(async function () {
		entered.resolve();
		await release.promise;
		return original.call(this);
	});
	const deletion = remove();
	try {
		await entered.promise;
		expect((await photo()).status).toBe('deleted');
		await expect(other.media.savePrepared(input)).rejects.toMatchObject({ code: 'MEDIA_BUSY' });
		await expect(other.media.deletePermanently(id, { authorized: true })).rejects.toMatchObject({ code: 'MEDIA_BUSY' });
		expect(await other.media.reconcile()).toEqual({ status: 'unavailable', reason: 'MEDIA_BUSY' });
		await expect(createBackupStaging({ dependencies }).prepare(blob)).rejects.toThrow();
		other.close();
		await expect(session.activateRestore({}, { authorized: true })).rejects.toThrow(/other Garden/);
	} finally {
		release.resolve();
		other.close();
		await deletion;
	}
	expect(await pair()).toBeUndefined();
});

it.each(['save', 'delete'])('handles session closure after the first durable %s phase', async operation => {
	if (operation === 'delete') await save();
	const method = operation === 'save' ? 'add' : 'put';
	const store = operation === 'save' ? 'mediaData' : 'media';
	const original = IDBObjectStore.prototype[method];
	const spy = vi.spyOn(IDBObjectStore.prototype, method).mockImplementation(function (...args) {
		if (this.name === store) this.transaction.addEventListener('complete', () => session.close());
		return original.apply(this, args);
	});
	await expect(operation === 'save' ? save() : remove()).rejects.toMatchObject({
		code: operation === 'save' ? 'MEDIA_SAVE_INCOMPLETE' : 'MEDIA_DELETE_INCOMPLETE',
	});
	spy.mockRestore();
	session = await start();
	expect((await report()).items).toEqual([{ id, status: operation === 'save' ? 'unassociated' : 'deleted-residual' }]);
	if (operation === 'save') expect(await save()).toMatchObject({ status: 'resumed' });
	else expect(await remove()).toMatchObject({ status: 'deleted' });
});

it.each(['tombstone', 'pointer'])('does not delete a pair if its %s changes during verification', async fault => {
	await save();
	const original = Blob.prototype.arrayBuffer;
	vi.spyOn(Blob.prototype, 'arrayBuffer').mockImplementationOnce(async function () {
		if (fault === 'tombstone') await garden.table('media').delete(id);
		else await control.table('configuration').update('main', { activeMediaDatabase: null });
		return original.call(this);
	});
	await expect(remove()).rejects.toMatchObject({ code: 'MEDIA_DELETE_INCOMPLETE' });
	expect(await pair()).toBeDefined();
});

it('checks the durable binary pair before writing Garden records', async () => {
	const original = IDBObjectStore.prototype.add;
	vi.spyOn(IDBObjectStore.prototype, 'add').mockImplementation(function (value, ...args) {
		if (this.name === 'mediaData') value = { ...value, thumbBlob: webp('wrong thumbnail') };
		return original.call(this, value, ...args);
	});
	await expect(save()).rejects.toMatchObject({ code: 'MEDIA_SAVE_INCOMPLETE' });
	expect(await photo()).toBeUndefined();
	expect(await (await pair()).thumbBlob.text()).toBe('wrong thumbnail');
});

it('rechecks ownership after the first commit and before metadata publication', async () => {
	const original = Blob.prototype.arrayBuffer;
	vi.spyOn(Blob.prototype, 'arrayBuffer')
		.mockImplementationOnce(original)
		.mockImplementationOnce(async function () {
			await control.table('collectionRegistry').delete(session.collectionId);
			return original.call(this);
		});
	await expect(save()).rejects.toMatchObject({ code: 'MEDIA_SAVE_INCOMPLETE' });
	expect(await photo()).toBeUndefined();
	expect(await pair()).toBeDefined();
});

it('reports Media phases and safe failures without exposing photo details', async () => {
	const saving = save();
	const current = () => operations.state.value.at(-1);
	expect(current()).toMatchObject({ type: 'media-save', status: 'running', cancellable: false });
	expect(operations.requestCancellation(current().id)).toBe(false);
	await saving;
	expect(current()).toMatchObject({ status: 'completed', phase: 'saving-metadata' });
	await expect(session.media.deletePermanently(id)).rejects.toMatchObject({ code: 'MEDIA_AUTHORIZATION_REQUIRED' });
	expect(current()).toMatchObject({ type: 'media-delete', status: 'failed', error: 'operation-failed' });
	await remove();
	expect(current()).toMatchObject({ type: 'media-delete', status: 'completed', phase: 'removing-pair' });
	expect(JSON.stringify(operations.state.value)).not.toContain(id);
});

it('cancels reconciliation between records and releases access without returning partial results', async () => {
	await save();
	await session.media.savePrepared(await prepared());
	const observed = [];
	const unsubscribe = operations.state.subscribe(items => {
		const item = items.at(-1);
		if (item?.type !== 'media-reconcile' || item.status !== 'running') return;
		observed.push([item.completed, item.total]);
		if (item.completed === 1) operations.requestCancellation(item.id);
	});
	try {
		expect(await report()).toEqual({ status: 'cancelled' });
		expect(observed).toEqual([[null, null], [0, 2], [1, 2]]);
		expect(operations.state.value.at(-1).status).toBe('cancelled');
	} finally {
		unsubscribe();
	}
	expect((await report()).items).toHaveLength(2);
	expect(operations.state.value.at(-1)).toMatchObject({ status: 'completed', completed: 2, total: 2 });
});

async function activateSnapshot(blob, beforeRestart) {
	const staging = createBackupStaging({ dependencies });
	const { marker } = await staging.prepare(blob);
	garden.close();
	try {
		await session.activateRestore(marker, { authorized: true });
		await beforeRestart?.(marker.databaseName);
	} finally {
		staging.release(marker);
	}
	session = await session.restart();
	expect(session.status).toBe('ready');
	garden = await openExisting(session.databaseName, dependencies);
}

const archive = async () => (await exportBackup({ source: session.backupSnapshotSource })).blob;

it.each(['accepted', 'rolled-back'])('keeps populated Media through Garden recovery (%s)', async outcome => {
	const original = session;
	const association = await link();
	const tag = { id: uuid(), name: 'Spring', color: '#112233', isSystem: false, createdAt: timestamp, updatedAt: timestamp };
	await garden.table('tags').add(tag);
	input.metadata.tagIds.push(tag.id);
	await save();
	await garden.table('gardens').update(association.gardenId, { thumbnailMediaId: id });
	const older = await archive();
	const newer = await prepared();
	await session.media.savePrepared(newer);
	const interrupted = await prepared();
	const failure = failWrite('media', 'add');
	await expect(session.media.savePrepared(interrupted)).rejects.toMatchObject({ code: 'MEDIA_SAVE_INCOMPLETE' });
	failure.mockRestore();
	const failed = operations.state.value.at(-1);

	await activateSnapshot(older, async name => {
		if (outcome === 'accepted') return;
		const candidate = await openExisting(name, dependencies);
		try {
			await candidate.table('tags').update(tag.id, { name: 'Modified after activation' });
		} finally {
			candidate.close();
		}
	});
	expect(session.recovery.status).toBe(outcome);
	expect(session.databaseName === original.databaseName).toBe(outcome === 'rolled-back');
	expect(session.collectionId).toBe(original.collectionId);
	expect(session.mediaDatabaseName).toBe(original.mediaDatabaseName);
	expect(await control.table('collectionRegistry').toArray()).toEqual([{
		collectionId: original.collectionId, gardenDatabase: session.databaseName, mediaDatabase: images.name,
	}]);
	expect(await photo()).toEqual(input.metadata);
	expect(await garden.table('tags').toArray()).toEqual([tag]);
	expect(await links()).toEqual([association]);
	expect((await garden.table('gardens').get(association.gardenId)).thumbnailMediaId).toBe(id);
	await expect(original.media.deletePermanently(id, { authorized: true })).rejects.toMatchObject({ code: 'MEDIA_UNAVAILABLE' });
	expect((await report()).items).toEqual(expect.arrayContaining([
		{ id, status: 'available' },
		{ id: newer.metadata.id, status: outcome === 'accepted' ? 'unassociated' : 'available' },
		{ id: interrupted.metadata.id, status: 'unassociated' },
	]));
	expect(await images.table('mediaData').count()).toBe(3);
	for (const record of [input, newer, interrupted]) {
		const stored = await images.table('mediaData').get(record.metadata.id);
		expect(await stored.displayBlob.text()).toBe('display');
		expect(await stored.thumbBlob.text()).toBe('thumb');
	}
	expect(await session.media.savePrepared(interrupted)).toMatchObject({ status: 'resumed' });
	expect(operations.state.value.find(item => item.id === failed.id)).toMatchObject({ status: 'failed', error: 'incomplete' });
	expect(await garden.table('media').get(newer.metadata.id)).toEqual(outcome === 'accepted' ? undefined : newer.metadata);
});

it('preserves a backed-up tombstone and references across restore until authorized residual removal', async () => {
	const association = await link();
	await save();
	const failure = failWrite('mediaData', 'delete');
	await expect(remove()).rejects.toMatchObject({ code: 'MEDIA_DELETE_INCOMPLETE' });
	failure.mockRestore();
	const tombstone = await photo();
	await activateSnapshot(await archive());
	expect(await report()).toEqual({ status: 'ready', items: [{ id, status: 'deleted-residual' }] });
	await expect(save()).rejects.toMatchObject({ code: 'MEDIA_DELETED' });
	await remove();
	expect(await photo()).toEqual(tombstone);
	expect(await links()).toEqual([association]);
	expect(await pair()).toBeUndefined();
});

it('keeps populated binaries isolated when Media ownership changes during the restart gap', async () => {
	await save();
	await activateSnapshot(await archive(), () => images.table('identity').update('main', { collectionId: uuid() }));
	expect(session.mediaDatabaseName).toBeNull();
	expect(await photo()).toEqual(input.metadata);
	expect(await report()).toMatchObject({ status: 'unavailable' });
	await expect(remove()).rejects.toMatchObject({ code: 'MEDIA_UNAVAILABLE' });
	expect(await photo()).toEqual(input.metadata);
	expect(await (await pair()).displayBlob.text()).toBe('display');
});

it('preserves unassociated images through confirmed emergency reset and restore', async () => {
	await save();
	const file = await archive();
	const later = await prepared();
	await session.media.savePrepared(later);
	session.close();
	garden.close();
	await control.table('configuration').delete('main');
	const recovery = await start();
	const ask = vi.fn(async kind => kind === 'reset-and-restore');
	expect(await recovery.resetAndRestore(file, { ask })).toMatchObject({ status: 'restart-required' });
	session = await start();
	expect(session.mediaDatabaseName).toBe(images.name);
	expect(session.recovery.status).toBe('accepted');
	expect((await report()).items).toEqual(expect.arrayContaining([
		{ id, status: 'available' }, { id: later.metadata.id, status: 'unassociated' },
	]));
	expect(await images.table('mediaData').count()).toBe(2);
});

it.each([
	['verified', 'available'],
	['corrupt', 'invalid'],
	['foreign', 'invalid'],
])('restores pre-deletion metadata after incomplete removal with a %s residual pair', async (variant, status) => {
	await save();
	const earlier = await archive();
	const failure = failWrite('mediaData', 'delete');
	await expect(remove()).rejects.toMatchObject({ code: 'MEDIA_DELETE_INCOMPLETE', id });
	failure.mockRestore();
	const deletion = operations.state.value.at(-1);
	expect(deletion).toMatchObject({ type: 'media-delete', status: 'failed', error: 'incomplete' });
	expect((await photo()).status).toBe('deleted');
	expect(await report()).toEqual({ status: 'ready', items: [{ id, status: 'deleted-residual' }] });

	if (variant === 'corrupt') await images.table('mediaData').update(id, { displayBlob: webp('changed') });
	if (variant === 'foreign') await images.table('mediaData').update(id, { collectionId: uuid() });
	const residual = await pair();
	await activateSnapshot(earlier);
	expect(session.recovery.status).toBe('accepted');
	expect(session.mediaDatabaseName).toBe(images.name);
	expect(await photo()).toEqual(input.metadata);
	expect(await report()).toEqual({ status: 'ready', items: [{ id, status }] });
	expect(await pair()).toEqual(residual);
	expect(operations.state.value.find(item => item.id === deletion.id)).toEqual(deletion);
});

it('restoring metadata after completed deletion leaves missing bytes missing', async () => {
	await save();
	const earlier = await archive();
	await remove();
	await activateSnapshot(earlier);
	expect(await report()).toEqual({ status: 'ready', items: [{ id, status: 'missing' }] });
	await expect(save()).rejects.toMatchObject({ code: 'MEDIA_CONFLICT' });
	expect(await pair()).toBeUndefined();
});

it('an interrupted first save alone prevents pristine cross-collection replacement', async () => {
	const snapshot = await session.backupSnapshotSource.capture();
	snapshot.dataset.collection[0].collectionId = uuid();
	const { blob } = await exportBackup({ snapshot });
	const failure = failWrite('media', 'add');
	await expect(save()).rejects.toMatchObject({ code: 'MEDIA_SAVE_INCOMPLETE' });
	failure.mockRestore();
	expect(await photo()).toBeUndefined();
	const staging = createBackupStaging({ dependencies });
	const { marker } = await staging.prepare(blob);
	try {
		await expect(session.activateRestore(marker, { authorized: true })).rejects.toMatchObject({
			code: 'COLLECTION_MISMATCH', restartRequired: false,
		});
	} finally {
		await staging.discard(marker);
	}
	expect(await report()).toEqual({ status: 'ready', items: [{ id, status: 'unassociated' }] });
	expect(await save()).toEqual({ id, status: 'resumed' });
});

// Exercise the real preparation and two-database path with only browser codecs stubbed.
function importer(estimate, onEncode) {
	const file = new File([Uint8Array.of(255, 216, 255)], 'private.jpg');
	let index = 0;
	vi.stubGlobal('navigator', { storage: { estimate } });
	vi.stubGlobal('createImageBitmap', vi.fn(async () => ({ width: 2, height: 2, close() {} })));
	vi.stubGlobal('document', { createElement: () => ({
		getContext: () => ({ save() {}, restore() {}, transform() {}, drawImage() {} }),
		toBlob(callback) {
			const output = onEncode?.(index++) ?? 'a';
			callback(output === false ? null : webp('RIFF1234WEBP' + output));
		},
	}) });
	return file;
}

afterEach(() => vi.unstubAllGlobals());

it('runs one private, sequential batch and skips verified duplicates even at zero headroom', async () => {
	const estimate = vi.fn(async () => ({ quota: 50_000_026, usage: 0 }));
	const file = importer(estimate, index => index === 0 ? false : 'a');
	const start = operations.state.value.length;
	const result = await session.media.importPhotos([new File(['x'], 'bad'), file, file, file]);
	expect(result).toMatchObject({
		selected: 4, unsupported: 1, failed: 1, imported: 1, duplicate: 1, bytesAdded: 26, unprocessed: 0, stopReason: null,
	});
	expect(result.items.map(item => item.reason)).toEqual(['unsupported-format', 'display-encode-failed', undefined, 'duplicate']);
	expect(result.items[3].id).toBe(result.items[2].id);
	expect(estimate).toHaveBeenCalledOnce();
	expect(await links()).toEqual([]);
	const records = operations.state.value.slice(start);
	expect(records).toMatchObject([{ type: 'media-import', completed: 4, total: 4, status: 'completed' }]);
	expect(JSON.stringify(records)).not.toContain('private');
	expect(await session.media.photoUsage()).toMatchObject({ usedBytes: 26 });
});

it.each(['missing', 'deleted', 'wrong digest', 'unassociated', 'invalid thumbnail'])('does not reuse or repair %s data', async state => {
	const file = importer(async () => { throw Error('not supported'); });
	const first = await session.media.importPhotos(file);
	const key = first.items[0].id;
	const pairs = images.table('mediaData');
	const photos = garden.table('media');
	if (state === 'missing') await pairs.delete(key);
	if (state === 'deleted') await photos.update(key, { status: 'deleted', deletedAt: timestamp });
	if (state === 'wrong digest') await pairs.update(key, { displayBlob: webp('changed') });
	if (state === 'unassociated') await photos.delete(key);
	if (state === 'invalid thumbnail') await pairs.update(key, { thumbBlob: new Blob(['bad']) });
	const original = await photos.get(key);
	const result = await session.media.importPhotos(file);
	expect(result.imported).toBe(1);
	expect(result.items[0].id).not.toBe(key);
	expect(await photos.get(key)).toEqual(original);
	expect(await pairs.count()).toBe(state === 'missing' ? 1 : 2);
});

it('accounts for lagging estimates across a batch and stops before the next write', async () => {
	const file = importer(async () => ({ quota: 50_000_026, usage: 0 }), index => String(index));
	expect(await session.media.importPhotos([file, file, file])).toMatchObject({
		imported: 1, failed: 1, unprocessed: 1, bytesAdded: 26, stopReason: 'protected-space',
	});
	expect(createImageBitmap).toHaveBeenCalledTimes(2);
});

it('excludes a competing import and limit change during capacity checks', async () => {
	const entered = Promise.withResolvers();
	const resume = Promise.withResolvers();
	const file = importer(() => { entered.resolve(); return resume.promise; });
	const first = session.media.importPhotos(file);
	await entered.promise;
	try {
		expect((await session.media.importPhotos(file)).stopReason).toBe('busy');
		await expect(session.media.setPhotoLimit(100)).rejects.toMatchObject({ code: 'MEDIA_BUSY' });
	} finally {
		resume.resolve();
	}
	expect((await first).imported).toBe(1);
});

it('honors cancellation during capacity checks without losing previous saves', async () => {
	const estimate = vi.fn().mockResolvedValueOnce(undefined).mockImplementation(() => {
		operations.requestCancellation(operations.state.value.at(-1).id);
	});
	const file = importer(estimate, index => String(index));
	expect(await session.media.importPhotos([file, file, file])).toMatchObject({
		imported: 1, failed: 0, unprocessed: 2, stopReason: 'cancelled', bytesAdded: 26,
	});
	expect(operations.state.value.at(-1).status).toBe('cancelled');
	expect(await images.table('mediaData').count()).toBe(1);
});

it.each(['mediaData', 'media'])('reports actual retained bytes on a quota failure in %s', async store => {
	const file = importer();
	failWrite(store, 'add');
	const result = await session.media.importPhotos([file, file]);
	const partial = store === 'media';
	expect(result).toMatchObject({
		imported: 0, failed: 1, unprocessed: 1, stopReason: partial ? 'partial-write' : 'quota',
		bytesAdded: partial ? 26 : 0,
	});
	expect((await session.media.photoUsage()).usedBytes).toBe(result.bytesAdded);
	if (partial) {
		expect(result.items[0].cause).toBe('quota');
		expect((await report()).items).toEqual([{ id: result.items[0].id, status: 'unassociated' }]);
	}
});

it('stops on foreign ownership and never reconnects the candidate', async () => {
	const file = importer();
	const first = await session.media.importPhotos(file);
	await images.table('mediaData').update(first.items[0].id, { collectionId: uuid() });
	expect(await session.media.importPhotos([file, file])).toMatchObject({
		stopReason: 'storage-unavailable', failed: 1, unprocessed: 1, bytesAdded: 0,
	});
	expect(await images.table('mediaData').count()).toBe(1);
});

it('finishes both commits when cancelled during the first write', async () => {
	const file = importer();
	const original = IDBObjectStore.prototype.add;
	vi.spyOn(IDBObjectStore.prototype, 'add').mockImplementation(function (...args) {
		if (this.name === 'mediaData') operations.requestCancellation(operations.state.value.at(-1).id);
		return original.apply(this, args);
	});
	expect(await session.media.importPhotos([file, file])).toMatchObject({
		stopReason: 'cancelled', imported: 1, unprocessed: 1, bytesAdded: 26,
	});
	expect(operations.state.value.at(-1)).toMatchObject({ completed: 1, status: 'cancelled' });
	expect((await report()).items).toMatchObject([{ status: 'available' }]);
});

it('resumes retained pairs and accepts complete retries without spending new capacity', async () => {
	const failure = failWrite('media', 'add');
	await expect(save()).rejects.toMatchObject({ code: 'MEDIA_SAVE_INCOMPLETE' });
	failure.mockRestore();
	const estimate = vi.fn(async () => ({ quota: 0, usage: 0 }));
	importer(estimate);
	expect((await save()).status).toBe('resumed');
	expect((await save()).status).toBe('unchanged');
	expect(estimate).not.toHaveBeenCalled();
	await expect(session.media.savePrepared(await prepared())).rejects.toMatchObject({ code: 'GARDEN_SPACE' });
});

it('continues past an invalid hash candidate to a later verified match', async () => {
	const file = importer();
	const first = await session.media.importPhotos(file);
	const key = first.items[0].id;
	const photos = garden.table('media');
	const earlier = { ...await photos.get(key), id: '00000000-0000-4000-8000-000000000001' };
	await photos.add(earlier);
	const result = await session.media.importPhotos(file);
	expect(result.items).toMatchObject([{ status: 'duplicate', id: key }]);
	expect(await photos.count()).toBe(2);
});

it('processes large selections one file at a time and continues after read errors', async () => {
	let active = 0;
	const file = {
		name: 'bad.jpg',
		async arrayBuffer() {
			active++;
			await Promise.resolve();
			if (active > 1) return new ArrayBuffer(0);
			active--;
			throw Error('unreadable');
		},
	};
	const result = await session.media.importPhotos(Array(1025).fill(file));
	expect(result).toMatchObject({ selected: 1025, failed: 1025, unprocessed: 0, stopReason: null });
	expect(active).toBe(0);
});

it('scans Media once per batch and deducts only committed pairs across missing and stale estimates', async () => {
	await save();
	const cursor = vi.spyOn(IDBObjectStore.prototype, 'openCursor');
	const scans = () => cursor.mock.contexts.filter(store => store.name === 'mediaData').length;
	const estimate = vi.fn()
		.mockResolvedValueOnce({ quota: 50_000_152, usage: 100 })
		.mockRejectedValueOnce(Error('temporarily unavailable'))
		.mockResolvedValueOnce({ quota: 50_000_152, usage: 100 });
	const file = importer(estimate, index => 'aabbaaccdd'[index]);
	const result = await session.media.importPhotos([file, file, file, file, file]);
	expect(result).toMatchObject({
		imported: 2, duplicate: 1, failed: 1, unprocessed: 1, stopReason: 'protected-space', bytesAdded: 52,
	});
	expect(estimate).toHaveBeenCalledTimes(3);
	expect(scans()).toBe(1);
	expect((await session.media.importPhotos(file)).imported).toBe(1);
	expect(scans()).toBe(2);
	expect((await session.media.photoUsage()).usedBytes).toBe(90);
});

it('preserves exhausted headroom when the next estimate disappears', async () => {
	const estimate = vi.fn().mockResolvedValueOnce({ quota: 50_000_026, usage: 0 });
	const file = importer(estimate, index => String(index));
	expect(await session.media.importPhotos([file, file])).toMatchObject({
		imported: 1, failed: 1, stopReason: 'protected-space', bytesAdded: 26,
	});
	expect(await images.table('mediaData').count()).toBe(1);
});

it.each(['complete', 'cancel', 'quota', 'partial'])('holds the batch across decoding and releases it after %s', async outcome => {
	await save();
	const other = await start();
	const file = importer(undefined, index => String(index));
	const entered = Promise.withResolvers();
	const resume = Promise.withResolvers();
	const decode = createImageBitmap.getMockImplementation();
	createImageBitmap.mockImplementationOnce(decode).mockImplementationOnce(async () => {
		entered.resolve();
		await resume.promise;
		return decode();
	});
	const pending = session.media.importPhotos([file, file]);
	const operation = operations.state.value.at(-1);
	let failure;
	try {
		await entered.promise;
		expect((await other.media.importPhotos(file)).stopReason).toBe('busy');
		await expect(other.media.deletePermanently(id, { authorized: true })).rejects.toMatchObject({ code: 'MEDIA_BUSY' });
		await expect(other.media.savePrepared(input)).rejects.toMatchObject({ code: 'MEDIA_BUSY' });
		await expect(other.media.setPhotoLimit(100)).rejects.toMatchObject({ code: 'MEDIA_BUSY' });
		expect((await other.media.photoUsage()).usedBytes).toBe(38);
		expect((await other.media.reconcile()).items).toHaveLength(2);
		// An ordinary Garden write can complete while the decoder is suspended.
		await createGardensService(other.repositories.gardens).create({
			name: 'During import', locationId: DEFAULT_LOCATION_ID, typeIds: ['other'],
		});
		if (outcome === 'cancel') operations.requestCancellation(operation.id);
		if (outcome === 'quota' || outcome === 'partial') failure = failWrite(outcome === 'quota' ? 'mediaData' : 'media', 'add');
	} finally {
		resume.resolve();
		await pending;
		failure?.mockRestore();
		other.close();
	}
	const result = await pending;
	const bytes = outcome === 'complete' || outcome === 'partial' ? 52 : 26;
	expect(result.bytesAdded).toBe(bytes);
	expect(result.stopReason).toBe({ complete: null, cancel: 'cancelled', quota: 'quota', partial: 'partial-write' }[outcome]);
	expect((await session.media.photoUsage()).usedBytes).toBe(12 + bytes);
	expect((await remove()).status).toBe('deleted');
	expect((await session.media.importPhotos(file)).imported).toBe(1);
});

it('uses measured retained bytes and committed growth at the exact configured limit', async () => {
	// Simulate a large retained display without allocating hundreds of MB.
	await images.table('mediaData').add(input.pair);
	const size = Object.getOwnPropertyDescriptor(Blob.prototype, 'size').get;
	vi.spyOn(Blob.prototype, 'size', 'get').mockImplementation(function () {
		const bytes = size.call(this);
		return bytes === 7 ? 300_000_000 - 5 - 26 : bytes;
	});
	const file = importer(undefined, index => 'aaaabb'[index]);
	expect(await session.media.importPhotos([file, file, file])).toMatchObject({
		imported: 1, duplicate: 1, failed: 1, bytesAdded: 26, warning: true, stopReason: 'photo-limit',
	});
	expect((await session.media.photoUsage()).remainingBytes).toBe(0);
});

it('imports reviewed camera variants once and reuses the verified pair without decoding or encoding', async () => {
	const encode = vi.fn();
	importer(async () => ({ quota: 50_000_026, usage: 0 }), encode);
	const capture = {
		capturedAt: new Date(2026, 10, 15, 12).getTime(),
		display: { width: 1920, height: 1080 },
		displayBlob: webp('RIFF1234WEBPa'), thumbBlob: webp('RIFF1234WEBPb'),
	};
	const first = await session.media.importCapture(capture);
	expect(first).toMatchObject({ imported: 1, bytesAdded: 26 });
	const photoId = first.items[0].id;
	expect(await garden.table('media').get(photoId)).toMatchObject({
		photoDate: '2026-11-15', originalFilename: `Camera-${capture.capturedAt}.webp`,
		originalWidth: 1920, originalHeight: 1080,
	});
	expect(await session.media.importCapture(capture)).toMatchObject({
		duplicate: 1, bytesAdded: 0, items: [{ id: photoId }],
	});
	expect(await links()).toEqual([]);
	expect(createImageBitmap).not.toHaveBeenCalled();
	expect(encode).not.toHaveBeenCalled();
});

it('restricts snapshots and live changes to active Garden photo IDs, including an empty scope', async () => {
	await save();
	await session.media.savePrepared(await prepared());
	const scoped = vi.fn();
	const empty = vi.fn();
	const stop = session.media.watchPhotos(scoped, { ids: [id] });
	const stopEmpty = session.media.watchPhotos(empty, { ids: [] });
	await vi.waitFor(() => {
		expect(scoped.mock.lastCall?.[0].items.map(item => item.record.id)).toEqual([id]);
		expect(empty).toHaveBeenCalledWith({ status: 'ready', items: [] });
	});
	await session.media.savePrepared(await prepared());
	expect(scoped).toHaveBeenCalledTimes(1);
	await remove();
	expect(scoped).toHaveBeenLastCalledWith({ status: 'ready', items: [] });
	expect(empty).toHaveBeenCalledTimes(1);
	stop();
	stopEmpty();
});

it('streams committed photos once, independently of links and pair availability', async () => {
	await link();
	await link();
	await save();
	const notify = vi.fn();
	const stop = session.media.watchPhotos(notify);
	await vi.waitFor(() => expect(notify).toHaveBeenCalled());
	const ids = () => notify.mock.lastCall[0].items.map(item => item.record.id);
	expect(ids()).toEqual([id]);
	await save();
	expect(notify).toHaveBeenCalledTimes(1);
	const next = await prepared();
	Object.assign(next.metadata, { photoDate: '2027-01-02', year: 2027, photoDateSource: 'manual' });
	next.pair.photoDate = next.metadata.photoDate;
	await session.media.savePrepared(next);
	expect(ids()).toEqual([next.metadata.id, id]);
	await images.table('mediaData').delete(next.metadata.id);
	expect(await session.media.getGridThumbnail(next.metadata.id)).toBeNull();
	await remove();
	expect(ids()).toEqual([next.metadata.id]);
	stop();
	await session.media.savePrepared(await prepared());
	expect(notify).toHaveBeenCalledTimes(3);
});

it('uses local import day for file dates and orders recent imports independently of capture', async () => {
	const importedAt = new Date(2028, 0, 1, 0, 10).toISOString();
	Object.assign(input.metadata, { photoDateSource: 'file', importedAt });
	input.pair.importedAt = importedAt;
	await save();
	const other = await prepared();
	Object.assign(other.metadata, { photoDateSource: 'manual', photoDate: '2029-04-02', year: 2029 });
	other.pair.photoDate = other.metadata.photoDate;
	await session.media.savePrepared(other);
	const read = options => new Promise(resolve => {
		const stop = session.media.watchPhotos(state => {
			stop();
			resolve(state.items.map(({ year, record }) => [year, record.id]));
		}, options);
	});
	expect(await read()).toEqual([['2029', other.metadata.id], ['2028', id]]);
	const subset = await session.media.photoUsage([id]);
	expect(subset.usedBytes).toBe((await session.media.getPhotoDetails([id])).bytes);
	expect(subset.usedBytes).toBeLessThan((await session.media.photoUsage()).usedBytes);
	expect(await read({ order: 'import', limit: 1 })).toEqual([['2028', id]]);
});

it('returns only verified display WebPs for the viewer', async () => {
	await save();
	expect(await (await session.media.getPhotoDisplay(id)).text()).toBe('display');
	await images.table('mediaData').update(id, { displayBlob: webp('changed') });
	expect(await session.media.getPhotoDisplay(id)).toBeNull();
	await images.table('mediaData').delete(id);
	expect(await session.media.getPhotoDisplay(id)).toBeNull();
});

it('reads only thumbnail bytes and rejects foreign pairs and stale bindings', async () => {
	await save();
	const readBytes = vi.spyOn(Blob.prototype, 'arrayBuffer');
	const thumb = await session.media.getGridThumbnail(id);
	expect(readBytes).not.toHaveBeenCalled();
	expect(await thumb.text()).toBe('thumb');
	await images.table('mediaData').update(id, { collectionId: uuid() });
	await expect(session.media.getGridThumbnail(id)).rejects.toThrow();
	await images.table('identity').clear();
	const notify = vi.fn();
	session.media.watchPhotos(notify);
	await vi.waitFor(() => expect(notify).toHaveBeenCalledWith({ status: 'unavailable' }));
});

it('publishes each import before preparing the next photo', async () => {
	const counts = [];
	const stop = session.media.watchPhotos(({ items }) => counts.push(items.length));
	await vi.waitFor(() => expect(counts).toEqual([0]));
	const beforeEncode = [];
	const file = importer(undefined, index => {
		if (index % 2 === 0) beforeEncode.push(counts.at(-1));
		return String(index);
	});
	expect((await session.media.importPhotos([file, file])).imported).toBe(2);
	stop();
	expect(beforeEncode).toEqual([0, 1]);
	expect(counts).toEqual([0, 1, 2]);
});

it('reads a verified Details preview and Garden names, counting each selected pair once', async () => {
	const { gardenId } = await link();
	await save();
	const next = await prepared();
	await session.media.savePrepared(next);
	const details = await session.media.getPhotoDetails([id]);
	expect(details.gardens).toEqual([{ id: gardenId, name: 'Garden' }]);
	expect(await details.preview.text()).toBe('display');
	expect(details.bytes).toBe(12);
	const ids = [id, next.metadata.id, id];
	expect(await session.media.getPhotoDetails(ids)).toEqual({ bytes: 24 });
	await images.table('mediaData').delete(id);
	expect(await session.media.getPhotoDetails(ids)).toEqual({ bytes: null });
	expect(await session.media.getPhotoDetails([id])).toEqual({ bytes: null, gardens: details.gardens });
});

it.each([
	['thumbnail', false, true],
	['display', true, false],
	['both', false, false],
])('reads remaining WebPs independently with %s missing and never repairs the pair', async (_, hasThumb, hasDisplay) => {
	const association = await link();
	await save();
	await garden.table('gardens').update(association.gardenId, { thumbnailMediaId: id });
	const partial = await pair();
	if (!hasThumb) delete partial.thumbBlob;
	if (!hasDisplay) delete partial.displayBlob;
	await images.table('mediaData').put(partial);

	const grid = await session.media.getGridThumbnail(id);
	const cover = await session.media.getThumbnail(id);
	const display = await session.media.getPhotoDisplay(id);
	const details = await session.media.getPhotoDetails([id]);
	expect(await grid?.text()).toBe(hasThumb ? 'thumb' : undefined);
	expect(cover.status).toBe(hasThumb ? 'available' : 'missing');
	expect(await cover.blob?.text()).toBe(hasThumb ? 'thumb' : undefined);
	expect(await display?.text()).toBe(hasDisplay ? 'display' : undefined);
	expect(await details.preview?.text()).toBe(hasDisplay ? 'display' : undefined);
	expect(details.bytes).toBeNull();
	expect(details.gardens[0].id).toBe(association.gardenId);
	expect((await report()).items).toEqual([{ id, status: 'invalid' }]);
	await expect(save()).rejects.toThrow();
	expect(await pair()).toEqual(partial);
	expect(await photo()).toEqual(input.metadata);
	expect(await links()).toEqual([association]);
	expect((await garden.table('gardens').get(association.gardenId)).thumbnailMediaId).toBe(id);
});

it('requires ownership, valid display hashes and active metadata even for independent reads', async () => {
	await save();
	const partial = await pair();
	delete partial.thumbBlob;
	await images.table('mediaData').put({ ...partial, displayBlob: webp('changed') });
	expect(await session.media.getPhotoDisplay(id)).toBeNull();
	await images.table('mediaData').put({ ...partial, collectionId: uuid() });
	expect(await session.media.getPhotoDisplay(id)).toBeNull();
	delete partial.displayBlob;
	partial.thumbBlob = input.pair.thumbBlob;
	await images.table('mediaData').put({ ...partial, collectionId: uuid() });
	expect(await session.media.getThumbnail(id)).toEqual({ status: 'invalid' });
	await expect(session.media.getGridThumbnail(id)).rejects.toThrow();
	await images.table('mediaData').put(partial);
	await garden.table('media').update(id, { status: 'deleted', deletedAt: timestamp });
	expect(await session.media.getThumbnail(id)).toEqual({ status: 'deleted' });
	expect(await session.media.getGridThumbnail(id)).toBeNull();
	await images.table('mediaData').put(input.pair);
	expect(await session.media.getPhotoDisplay(id)).toBeNull();
});

it('keeps shared maps separate from photos and changes only explicit primary designations', async () => {
	const gardens = gardenService();
	const a = await gardens.create(gardenFields);
	const b = await gardens.create(gardenFields);
	input.metadata.kind = 'map';
	await save();
	const second = await prepared();
	second.metadata.kind = 'map';
	await session.media.savePrepared(second);
	const other = second.metadata.id;
	expect(await session.media.listMapEntries()).toHaveLength(2);
	expect(await (await session.media.getMapDisplay(id)).text()).toBe('display');
	expect((await session.media.photoUsage([id])).usedBytes).toBe(0);
	expect(await session.media.listPhotoEntries([id])).toEqual([]);
	expect(await session.media.getPhotoDisplay(id)).toBeNull();
	await expect(gardens.associatePhotos([a.id], [id])).rejects.toMatchObject({ code: 'MEDIA_KIND_MISMATCH' });
	await expect(gardens.update(a.id, { thumbnailMediaId: id })).rejects.toMatchObject({ code: 'MEDIA_KIND_MISMATCH' });
	await expect(gardens.setPrimaryMap(a.id, id)).rejects.toMatchObject({ code: 'INVALID_PRIMARY_MAP' });
	await gardens.associateMaps([a.id, b.id], [id, other]);
	const detail = await session.media.getPhotoDetails([id], 'map');
	expect(detail.gardens.map(g => g.id).sort()).toEqual([a.id, b.id].sort());
	expect(await detail.preview.text()).toBe('display');
	expect((await session.media.photoUsage([id], 'map')).usedBytes).toBe(detail.bytes);
	expect(await session.media.getPhotoDetails([id])).toEqual({ bytes: null, gardens: [] });
	expect(await gardens.getById(a.id)).toEqual(a);
	expect(await gardens.listPhotoAssociations([a.id])).toEqual([]);
	expect(await gardens.listGardenAssociations([id])).toEqual([]);
	const before = await links();
	await gardens.setPrimaryMap(a.id, id);
	await gardens.setPrimaryMap(b.id, id);
	await gardens.setPrimaryMap(a.id, other);
	await gardens.setPrimaryMap(a.id, null);
	expect(await links()).toEqual(before);
	await gardens.setPrimaryMap(a.id, id);
	await gardens.removeMapAssociation(a.id, id);
	expect((await gardens.getById(a.id)).primaryMapId).toBeNull();
	expect((await gardens.getById(b.id)).primaryMapId).toBe(id);
	expect(await gardens.listMapAssociations([a.id])).toMatchObject([{ mediaId: other }]);
	expect(await gardens.listMapGardenAssociations([id])).toMatchObject([{ gardenId: b.id }]);
});

it('rechecks cover, primary and lifecycle blockers and preserves the linked image in both directions', async () => {
	await save();
	const gardens = gardenService();
	const a = await gardens.create({ ...gardenFields, subtitle: 'North', thumbnailMediaId: id });
	const b = await gardens.create({ ...gardenFields, subtitle: 'South' });
	await gardens.associatePhotos([b.id], [id]);
	const before = await links();
	expect(await session.media.reclassify(id, 'map')).toMatchObject({ allowed: false,
		blockers: [{ name: a.name, subtitle: 'North', reasons: ['replace-cover'] }] });
	await gardens.update(a.id, { thumbnailMediaId: null });
	expect((await session.media.checkReclassification(id, 'map')).allowed).toBe(true);
	await session.repositories.gardens.close(b.id, {}, { status: b.status, isClosed: false }, timestamp);
	expect(await session.media.reclassify(id, 'map')).toMatchObject({ allowed: false,
		blockers: [{ id: b.id, subtitle: 'South', reasons: ['unlock'] }] });
	await session.repositories.gardens.reopen(b.id, { status: b.status, isClosed: true }, timestamp);
	expect((await session.media.reclassify(id, 'map')).allowed).toBe(true);
	await gardens.setPrimaryMap(a.id, id);
	expect(await session.media.reclassify(id, 'photo')).toMatchObject({ allowed: false,
		blockers: [{ id: a.id, reasons: ['replace-primary-map'] }] });
	await gardens.setPrimaryMap(a.id, null);
	expect((await session.media.reclassify(id, 'photo')).allowed).toBe(true);
	expect(await photo()).toEqual({ ...input.metadata, updatedAt: expect.any(String) });
	expect(await links()).toEqual(before);
	expect(await (await pair()).displayBlob.text()).toBe('display');
	await session.repositories.gardens.archive(a.id, { status: a.status, isClosed: false }, timestamp);
	expect(await session.media.reclassify(id, 'map')).toMatchObject({ allowed: false,
		blockers: [{ id: a.id, reasons: ['unarchive'] }] });
});

it('reports cross-kind imports without returning a selectable photo or writing another pair', async () => {
	const file = importer(async () => ({ quota: 100000000, usage: 0 }));
	const result = await session.media.importMaps([file]);
	const existingId = result.items[0].id;
	expect(await session.media.importPhotos([file])).toMatchObject({ failed: 1, imported: 0,
		items: [{ reason: 'cross-kind-duplicate', existingId, existingKind: 'map' }] });
	expect(await images.table('mediaData').count()).toBe(1);
	expect(await session.media.listMapEntries()).toHaveLength(1);
	await session.media.reclassify(existingId, 'photo');
	expect((await session.media.importMaps([file])).items[0]).toMatchObject({ reason: 'cross-kind-duplicate', existingKind: 'photo' });
});

it('rolls back failed unlinking and explicitly recovers the template map without changing its source Garden', async () => {
	const gardens = gardenService();
	input.metadata.kind = 'map';
	await save();
	const row = await gardens.create(gardenFields);
	await gardens.associateMaps([row.id], [id]);
	await gardens.setPrimaryMap(row.id, id);
	const templates = session.repositories.gardenTemplates;
	const template = await templates.createFromGarden({
		name: 'North', gardenId: row.id, createdAt: timestamp, updatedAt: timestamp,
	});
	expect(template.configuration.primaryMapId).toBe(id);
	const failure = failWrite('gardens', 'put');
	await expect(gardens.removeMapAssociation(row.id, id)).rejects.toThrow();
	failure.mockRestore();
	expect(await links()).toHaveLength(1);
	expect((await gardens.getById(row.id)).primaryMapId).toBe(id);
	await gardens.removeMapAssociation(row.id, id);
	expect((await templates.getById(template.id)).configuration.primaryMapId).toBe(id);
	await session.media.reclassify(id, 'photo');
	expect(await templates.getById(template.id)).toMatchObject({
		configuration: { primaryMapId: null }, previousPrimaryMapId: id,
	});
	expect(await session.media.checkReferenceRecovery('template', template.id)).toEqual({
		mediaId: id, canRestore: false, canDismiss: true, reason: 'wrong-kind',
	});
	await expect(session.media.restoreReference('template', template.id, id)).rejects.toMatchObject({ code: 'RECOVERY_UNAVAILABLE' });
	await session.media.reclassify(id, 'map');
	expect((await templates.getById(template.id)).configuration.primaryMapId).toBeNull();
	const restored = await session.media.restoreReference('template', template.id, id);
	expect(restored.configuration.primaryMapId).toBe(id);
	expect(restored).not.toHaveProperty('previousPrimaryMapId');
	expect((await gardens.getById(row.id)).primaryMapId).toBeNull();
	expect(await links()).toEqual([]);
	await session.media.reclassify(id, 'photo');
	await expect(session.media.replaceReference('template', template.id, id, id))
		.rejects.toMatchObject({ code: 'INVALID_REPLACEMENT' });
	const replacement = await prepared();
	replacement.metadata.kind = 'map';
	replacement.pair.displayBlob = webp('second map');
	replacement.metadata.contentHash = await hashDisplayBlob(replacement.pair.displayBlob);
	await session.media.savePrepared(replacement);
	const chosen = await session.media.replaceReference('template', template.id, id, replacement.metadata.id);
	expect(chosen.configuration.primaryMapId).toBe(replacement.metadata.id);
	expect(chosen).not.toHaveProperty('previousPrimaryMapId');
	await session.media.reclassify(id, 'map');
	await expect(session.media.restoreReference('template', template.id, id)).rejects.toMatchObject({ code: 'RECOVERY_UNAVAILABLE' });
	expect(await templates.getById(template.id)).toEqual(chosen);
});

it.each(['photo', 'map'])('skips binary reads for wrong-kind, missing and deleted %s thumbnail requests', async kind => {
	input.metadata.kind = kind;
	await save();
	const { getThumbnail, getGridThumbnail, getMapThumbnail, getMapGridThumbnail } = session.media;
	const [detail, grid] = kind === 'map' ? [getThumbnail, getGridThumbnail] : [getMapThumbnail, getMapGridThumbnail];
	const reads = vi.spyOn(IDBObjectStore.prototype, 'get');
	expect(await detail(id)).toEqual({ status: 'missing' });
	expect(await grid(id)).toBeNull();
	expect(await getMapThumbnail(uuid())).toEqual({ status: 'missing' });
	await garden.table('media').update(id, { status: 'deleted', deletedAt: timestamp });
	if (kind === 'map') {
		expect(await getMapThumbnail(id)).toEqual({ status: 'deleted' });
		expect(await getMapGridThumbnail(id)).toBeNull();
	}
	expect(reads.mock.contexts.some(store => store.name === 'mediaData')).toBe(false);
});

it('reads stored map thumbnails without display bytes and leaves partial pairs untouched', async () => {
	input.metadata.kind = 'map';
	await save();
	const data = images.table('mediaData');
	const { getMapThumbnail, getMapGridThumbnail, getMapDisplay } = session.media;
	const partial = await pair();
	delete partial.displayBlob;
	await data.put(partial);
	const detail = await getMapThumbnail(id);
	expect(detail.status).toBe('available');
	expect(await detail.blob.text()).toBe('thumb');
	expect(await (await getMapGridThumbnail(id)).text()).toBe('thumb');
	expect(await getMapDisplay(id)).toBeNull();
	expect(await pair()).toEqual(partial);
	await data.put({ ...input.pair, thumbBlob: null });
	expect(await getMapThumbnail(id)).toEqual({ status: 'missing' });
	expect(await getMapGridThumbnail(id)).toBeNull();
	expect(await (await getMapDisplay(id)).text()).toBe('display');
	expect((await pair()).thumbBlob).toBeNull();
	await data.delete(id);
	expect(await getMapThumbnail(id)).toEqual({ status: 'missing' });
	expect(await getMapGridThumbnail(id)).toBeNull();
});

it.each(['foreign collection', 'invalid WebP'])('rejects map thumbnails with %s', async fault => {
	input.metadata.kind = 'map';
	await save();
	await images.table('mediaData').update(id, fault === 'foreign collection'
		? { collectionId: uuid() } : { thumbBlob: new Blob(['bad']) });
	expect(await session.media.getMapThumbnail(id)).toEqual({ status: 'invalid' });
	await expect(session.media.getMapGridThumbnail(id)).rejects.toThrow();
});

async function draftWithCover() {
	const drafts = createGardenDraftsService(session.repositories.drafts);
	const draft = await drafts.create({ initialFields: { ...EMPTY_GARDEN_DRAFT_FIELDS, thumbnailMediaId: id } });
	return { draft, drafts };
}

it('invalidates all draft covers atomically and preserves recovery across unrelated saves', async () => {
	await save();
	const { drafts, draft } = await draftWithCover();
	const other = (await draftWithCover()).draft;
	const failure = failWrite('media', 'put');
	await expect(session.media.reclassify(id, 'map')).rejects.toThrow();
	failure.mockRestore();
	expect(await drafts.getById(draft.id)).toEqual(draft);
	expect(await drafts.getById(other.id)).toEqual(other);
	expect(await photo()).toEqual(input.metadata);
	await session.media.reclassify(id, 'map');
	const invalidated = await drafts.getById(draft.id);
	expect(invalidated).toMatchObject({ fields: { thumbnailMediaId: null }, previousThumbnailMediaId: id });
	await expect(drafts.save(draft)).rejects.toMatchObject({ code: 'MEDIA_KIND_MISMATCH' });
	const saved = await drafts.save({ id: draft.id, fields: { ...invalidated.fields, name: 'Updated' } });
	expect(saved.previousThumbnailMediaId).toBe(id);
	await session.media.dismissReference('draft', other.id, id);
	await session.media.reclassify(id, 'photo');
	expect(await session.media.checkReferenceRecovery('draft', draft.id)).toMatchObject({ canRestore: true, mediaId: id });
	expect(await session.media.checkReferenceRecovery('draft', other.id)).toMatchObject({ canRestore: false, reason: 'no-reference' });
	await images.table('mediaData').delete(id);
	const restored = await session.media.restoreReference('draft', draft.id, id);
	expect(restored.fields).toEqual({ ...draft.fields, name: 'Updated' });
	expect(restored).not.toHaveProperty('previousThumbnailMediaId');
	await expect(drafts.save({ ...saved, expectedCover: null })).rejects.toMatchObject({ code: 'GARDEN_DRAFT_CONFLICT' });
	expect(await drafts.getById(draft.id)).toEqual(restored);
	expect(await links()).toEqual([]);
});

it('forgets displaced media after replacement and rejects stale recovery actions', async () => {
	await save();
	const replacement = await prepared();
	await session.media.savePrepared(replacement);
	const { drafts, draft } = await draftWithCover();
	await session.media.reclassify(id, 'map');
	await session.media.reclassify(id, 'photo');
	const saved = await drafts.save({ id: draft.id, fields: { ...draft.fields, thumbnailMediaId: replacement.metadata.id } });
	expect(saved).not.toHaveProperty('previousThumbnailMediaId');
	await expect(session.media.restoreReference('draft', draft.id, id)).rejects.toMatchObject({ code: 'RECOVERY_UNAVAILABLE' });
	expect(await drafts.getById(draft.id)).toEqual(saved);
	await session.media.reclassify(replacement.metadata.id, 'map');
	await expect(session.media.dismissReference('draft', draft.id, id)).rejects.toMatchObject({ code: 'RECOVERY_UNAVAILABLE' });
	expect((await drafts.getById(draft.id)).previousThumbnailMediaId).toBe(replacement.metadata.id);
});

it('allows dismissal but never restores a deleted image', async () => {
	await save();
	const { draft } = await draftWithCover();
	await session.media.reclassify(id, 'map');
	await session.media.reclassify(id, 'photo');
	await remove();
	expect(await session.media.checkReferenceRecovery('draft', draft.id)).toMatchObject({ canRestore: false, reason: 'deleted' });
	await expect(session.media.restoreReference('draft', draft.id, id)).rejects.toMatchObject({ code: 'RECOVERY_UNAVAILABLE' });
	expect(await session.media.dismissReference('draft', draft.id, id)).not.toHaveProperty('previousThumbnailMediaId');
});

it('advances edit revisions and protects locked Garden drafts without a media link', async () => {
	await save();
	const owner = await gardenService().create(gardenFields);
	const { status, isClosed, saveAsTemplate, ...fields } = EMPTY_GARDEN_DRAFT_FIELDS;
	const { gardens, drafts } = session.repositories;
	const draft = { id: uuid(), kind: 'garden', isNew: false, subjectId: owner.id, baseUpdatedAt: owner.updatedAt,
		createdAt: timestamp, updatedAt: timestamp, fields: { ...fields, notes: 'Edit', thumbnailMediaId: id } };
	await gardens.writeEdit(owner.id, null, draft);
	const lifecycle = { status: owner.status, isClosed: false };
	await gardens.close(owner.id, {}, lifecycle, timestamp);
	expect(await session.media.reclassify(id, 'map')).toMatchObject({ allowed: false, blockers: [{ id: owner.id }] });
	expect(await drafts.getById(draft.id)).toEqual(draft);
	await gardens.reopen(owner.id, { ...lifecycle, isClosed: true }, timestamp);
	await session.media.reclassify(id, 'map');
	await expect(gardens.writeEdit(owner.id, draft, null)).rejects.toMatchObject({ code: 'GARDEN_DRAFT_CONFLICT' });
	const current = await drafts.getById(draft.id);
	expect(current.previousThumbnailMediaId).toBe(id);
	expect(current.baseUpdatedAt).toBe(owner.updatedAt);
	await session.media.reclassify(id, 'photo');
	await gardens.close(owner.id, {}, { status: owner.status, isClosed: false }, timestamp);
	expect(await session.media.checkReferenceRecovery('draft', draft.id)).toMatchObject({ canRestore: false, canDismiss: false });
	await expect(session.media.restoreReference('draft', draft.id, id)).rejects.toMatchObject({ code: 'RECOVERY_UNAVAILABLE' });
	await expect(session.media.dismissReference('draft', draft.id, id)).rejects.toMatchObject({ code: 'RECOVERY_UNAVAILABLE' });
	expect(await drafts.getById(draft.id)).toEqual(current);
});
