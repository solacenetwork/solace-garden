import { afterEach, expect, it, vi } from 'vitest';
import { IDBFactory, IDBKeyRange, IDBDatabase } from 'fake-indexeddb';
import { BlobReader, ZipReader, Uint8ArrayWriter } from '@zip.js/zip.js/lib/zip-core-native.js';
import { initializeDexieStorage } from '../../storage/dexie/initializeDexieStorage.js';
import { openExisting } from '../../storage/dexie/databaseLifecycle.js';
import { lockManager } from '../../storage/dexie/testLockManager.js';
import { createPhotoMetadata, hashDisplayBlob } from '../../storage/mediaValidation.js';
import { inspectFixture, parseSources } from './export.js';

const uuid = () => crypto.randomUUID();
const dependencies = () => ({ indexedDB: new IDBFactory(), IDBKeyRange, locks: lockManager() });
const timestamp = '2026-12-01T00:00:00.000Z';
const webp = text => new Blob(['RIFF1234WEBP', text], { type: 'image/webp' });
const allowed = new Map([['flower.jpg', []]]);
afterEach(() => {
	vi.restoreAllMocks();
	vi.unstubAllGlobals();
});

async function setup({ onTestFinished }) {
	vi.stubGlobal('createImageBitmap', async () => ({ close() {} }));
	const deps = dependencies();
	const session = await initializeDexieStorage({ dependencies: deps });
	const garden = await openExisting(session.databaseName, deps);
	const images = await openExisting(session.mediaDatabaseName, deps);
	onTestFinished(() => { garden.close(); images.close(); session.close(); });
	const fields = { id: uuid(), originalFilename: 'flower.jpg', importedAt: timestamp, photoDate: '2026-01-01' };
	const pair = { ...fields, collectionId: session.collectionId, displayBlob: webp('display'), thumbBlob: webp('thumb') };
	const photo = createPhotoMetadata({
		...fields, createdAt: timestamp, updatedAt: timestamp, title: 'Flower',
		photoDateSource: 'file', contentHash: await hashDisplayBlob(pair.displayBlob),
	});
	await garden.table('media').add(photo);
	await images.table('mediaData').add(pair);
	return { deps, garden, images, photo, pair };
}

it('reads the checked-in sources including shared references and accepts blank Garden cells', () => {
	expect(parseSources().get('pexels-gobral-4983086.jpg')).toHaveLength(2);
	const table = '| Original filename | Source | Garden | Photographer | URL |\n|---|---|---|---|---|\n';
	const row = '| flower.jpg | source | | name | url |';
	expect(parseSources(table + row)).toEqual(allowed);
	expect(() => parseSources(table + row + '\n' + row)).toThrow(/duplicate/);
});

it('leaves a fresh origin empty', async () => {
	const deps = dependencies();
	await expect(inspectFixture(allowed, deps)).rejects.toThrow();
	expect(await deps.indexedDB.databases()).toEqual([]);
});

it('only reads, keeps shared covers separate from links and exports exact bytes', async context => {
	const { deps, garden, images, photo, pair } = await setup(context);
	const cover = { id: uuid(), thumbnailMediaId: photo.id };
	const draft = { id: uuid(), kind: 'garden', subjectId: cover.id, fields: { thumbnailMediaId: photo.id } };
	const link = { id: uuid(), gardenId: uuid(), mediaId: photo.id, createdAt: timestamp };
	await garden.table('gardens').bulkAdd([cover, { id: link.gardenId }]);
	await garden.table('drafts').add(draft);
	await garden.table('gardenMedia').add(link);
	await garden.table('media').add({ id: uuid(), originalFilename: 'private.jpg' });
	const orphan = uuid();
	await images.table('mediaData').add({ ...pair, id: orphan });
	const transactions = vi.spyOn(IDBDatabase.prototype, 'transaction');
	const result = await inspectFixture(new Map([['flower.jpg', [cover.id, draft.id]]]), deps);
	expect(result.issues).toEqual([]);
	expect(result.unmatched).toEqual([orphan]);
	expect(result.excluded).toHaveLength(1);
	expect(transactions.mock.calls.every(([, mode]) => !mode || mode === 'readonly')).toBe(true);
	const reader = new ZipReader(new BlobReader(await result.zip()), { useWebWorkers: false });
	try {
		const entries = await reader.getEntries();
		expect(entries.map(entry => entry.filename)).toEqual(['sample-media.json', `display/${photo.id}.webp`, `thumbnails/${photo.id}.webp`]);
		const bytes = index => entries[index].getData(new Uint8ArrayWriter());
		const json = new TextDecoder().decode(await bytes(0));
		expect(json).not.toContain('private.jpg');
	expect(json).not.toContain(orphan);
		expect(JSON.parse(json)).toMatchObject({
			collection: { collectionId: pair.collectionId }, media: [photo], gardenMedia: [link],
			covers: [{ kind: 'garden', ...cover }, { kind: 'draft', id: draft.id, subjectId: cover.id, thumbnailMediaId: photo.id }],
		});
		expect(await bytes(1)).toEqual(new Uint8Array(await pair.displayBlob.arrayBuffer()));
		expect(await bytes(2)).toEqual(new Uint8Array(await pair.thumbBlob.arrayBuffer()));
	} finally { await reader.close(); }
});

it('allows standalone photos and blocks missing, ambiguous or unmatched sources', async context => {
	const { deps, garden, photo } = await setup(context);
	expect((await inspectFixture(allowed, deps)).zip).toBeTypeOf('function');
	const sources = new Map([['flower.jpg', [uuid()]], ['missing.jpg', []]]);
	const result = await inspectFixture(sources, deps);
	expect(result.zip).toBeUndefined();
	expect(result.issues).toEqual([expect.stringMatching(/Unmatched/), expect.stringMatching(/Missing/)]);
	await garden.table('media').add({ ...photo, id: uuid() });
	expect((await inspectFixture(allowed, deps)).issues[0]).toMatch(/Ambiguous/);
});

it('rejects foreign, corrupt, mismatched and missing pairs', async context => {
	const { deps, images, pair } = await setup(context);
	for (const change of [{ collectionId: uuid() }, { displayBlob: webp('bad') },
		{ originalFilename: 'private.jpg' }, { thumbBlob: webp('').slice(0, 2, 'image/webp') }, { thumbBlob: null }]) {
		await images.table('mediaData').put({ ...pair, ...change });
		expect((await inspectFixture(allowed, deps)).zip).toBeUndefined();
	}
	await images.table('identity').update('main', { collectionId: uuid() });
	await expect(inspectFixture(allowed, deps)).rejects.toThrow(/ownership/);
});
