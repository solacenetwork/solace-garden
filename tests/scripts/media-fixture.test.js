import { readFile } from 'node:fs/promises';
import { IDBFactory, IDBObjectStore } from 'fake-indexeddb';
import { afterEach, expect, it, vi } from 'vitest';
import fixture from '../fixtures/sample-data.json';
import manifest from '../fixtures/sample-media.json';
import { APP_ORIGIN, parseArguments, validateStorageState } from './fixture-state.mjs';
import { loadDatabase } from './load-database.test-helper.js';
import { missingSimulation, planMedia, readMediaFixture } from './media-fixture.mjs';
import { mediaStorage } from './media-storage.mjs';

const base = validateStorageState(fixture);
const options = { allowMedia: true, allowProfile: true, allowForce: true };

afterEach(() => {
	vi.restoreAllMocks();
	vi.unstubAllGlobals();
});

it('opts in only on restore while retaining profile safeguards', () => {
	expect(parseArguments([], options)).toMatchObject({ force: false, profileName: null, withMedia: false });
	expect(parseArguments(['--with-media', '--profile', 'review'], options)).toMatchObject({
		withMedia: true, force: false, profileName: 'review',
	});
	expect(parseArguments(['sample-data.json', '--profile', 'review', '--with-media', '--force'], options).force).toBe(true);
	expect(() => parseArguments(['--with-media'], { allowProfile: true })).toThrow(/Unknown/);
	for (const args of [['--force'], ['--with-media'], ['--profile', '../elsewhere']]) {
		expect(() => parseArguments(['--with-media', ...args], options)).toThrow();
	}
});

it.each([
	['collection', m => { m.collection.collectionId = crypto.randomUUID(); }],
	['metadata', m => { m.media[0].year++; }],
	['pair ownership', m => { m.mediaData[0].collectionId = crypto.randomUUID(); }],
	['missing pair', m => m.mediaData.pop()],
	['duplicate pair', m => m.mediaData.push(m.mediaData[0])],
	['path traversal', m => { m.mediaData[0].thumbnail = '../other.webp'; }],
	['unknown cover', m => { m.covers[0].id = crypto.randomUUID(); }],
	['duplicate cover', m => m.covers.push(m.covers[0])],
	['draft subject', m => { m.covers.find(row => row.kind === 'draft').subjectId = crypto.randomUUID(); }],
	['missing tag', m => m.media[0].tagIds.push(crypto.randomUUID())],
	['missing association target', m => m.gardenMedia.push({
		id: crypto.randomUUID(), gardenId: crypto.randomUUID(), mediaId: m.media[0].id, createdAt: m.media[0].createdAt,
	})],
])('rejects invalid media before writing — %s', (_, change) => {
	const broken = structuredClone(manifest);
	change(broken);
	expect(() => planMedia(base, broken)).toThrow();
});

it('rejects corrupt display bytes and malformed thumbnail files before launch', async () => {
	for (const folder of ['display', 'thumbnails']) {
		const read = async (path, encoding) => {
			const value = await readFile(path, encoding);
			if (path.endsWith(manifest.mediaData[0][folder === 'display' ? 'display' : 'thumbnail'])) {
				value[folder === 'display' ? value.length - 1 : 0] ^= 1;
			}
			return value;
		};
		await expect(readMediaFixture(base, read)).rejects.toThrow(folder === 'display' ? /hash mismatch/ : /Invalid WebP/);
	}
});

async function setup() {
	vi.stubGlobal('location', { origin: APP_ORIGIN });
	vi.stubGlobal('indexedDB', new IDBFactory());
	vi.stubGlobal('createImageBitmap', vi.fn(async () => ({ close() {} })));
	for (const db of base.fixture.origins[0].indexedDB) await loadDatabase(indexedDB, db);
	return readMediaFixture(base);
}

it('persists exact WebPs, shared covers, drafts, tags and independent associations across reopened connections', async () => {
	const plan = await setup();
	const enriched = structuredClone(manifest);
	const [photo] = enriched.media;
	const tag = {
		id: crypto.randomUUID(), name: 'Sample', color: '#123456', isSystem: false,
		createdAt: photo.createdAt, updatedAt: photo.updatedAt,
	};
	enriched.tags.push(tag);
	photo.tagIds.push(tag.id);
	enriched.gardenMedia.push({
		id: crypto.randomUUID(), gardenId: plan.next.gardens[0].id, mediaId: photo.id, createdAt: photo.createdAt,
	});
	plan.next = planMedia(base, enriched).next;
	expect(plan.next.gardenMedia).toHaveLength(1);
	expect(plan.next.gardens.filter(row => row.thumbnailMediaId)).toHaveLength(63);
	expect(plan.next.drafts.filter(row => row.fields?.thumbnailMediaId)).toHaveLength(6);
	expect(plan.binaries).toHaveLength(64);
	expect(plan.garden.rows.media).toEqual([]);
	await mediaStorage({ plan, apply: true });
	await mediaStorage({ plan, apply: false });
	await expect(mediaStorage({ plan, apply: true })).rejects.toThrow(/Unexpected/);
	plan.binaries[0].thumbnail = 'AAAA';
	await expect(mediaStorage({ plan, apply: false })).rejects.toThrow(/thumbBlob differs/);
	plan.next.gardens[0].thumbnailMediaId = crypto.randomUUID();
	await expect(mediaStorage({ plan, apply: false })).rejects.toThrow(/gardens record/);
});

it('blocks failed decoding and compensates for aborted Garden writes before retry', async () => {
	const plan = await setup();
	createImageBitmap.mockRejectedValueOnce(new Error('invalid image'));
	await expect(mediaStorage({ plan, apply: true })).rejects.toThrow(/decode/);
	const put = vi.spyOn(IDBObjectStore.prototype, 'put').mockImplementationOnce(() => { throw new Error('write failure'); });
	await expect(mediaStorage({ plan, apply: true })).rejects.toThrow(/write failure/);
	put.mockRestore();
	await mediaStorage({ plan, apply: true });
	await mediaStorage({ plan, apply: false });
});

it('limits missing media to one explicit isolated restore scenario', () => {
	for (const args of [
		['--missing', 'both'], ['--with-media', '--missing'], ['--with-media', '--missing', 'all'],
		...[['--profile', 'review'], ['--force'], ['--profile', 'review', '--force'], ['--missing', 'display']]
			.map(extra => ['--with-media', '--missing', 'thumbnail', ...extra]),
	]) expect(() => parseArguments(args, options)).toThrow(/--missing/);
	expect(() => parseArguments(['--missing', 'display'], { allowProfile: true })).toThrow(/Unknown/);
	expect(parseArguments(['--with-media'], options).missing).toBeNull();
});

it.each([
	['thumbnail', ['thumbBlob']],
	['display', ['displayBlob']],
	['both', ['thumbBlob', 'displayBlob']],
])('removes only the Sunflowers %s and verifies all other persisted data', async (mode, fields) => {
	const { missing } = parseArguments(['--with-media', '--missing', mode], options);
	const plan = await setup();
	const simulation = missingSimulation(plan, missing);
	expect(simulation).toMatchObject({ id: '8faddc14-44f6-4eb6-bae2-a8b684882e72', fields });
	expect(simulation.summary).toContain('Sunflowers');
	await mediaStorage({ plan, apply: true });
	await mediaStorage({ plan, apply: false });
	await expect(mediaStorage({ plan, simulation, apply: false })).rejects.toThrow(/Expected missing/);
	await mediaStorage({ plan, simulation, apply: true });
	await mediaStorage({ plan, simulation, apply: false });
	await expect(mediaStorage({ plan, apply: false })).rejects.toThrow(/Invalid .*Blob/);
	plan.next.gardens.find(row => row.name === 'Sunflowers').thumbnailMediaId = null;
	expect(() => missingSimulation(plan, mode)).toThrow(/Sunflowers/);
});
