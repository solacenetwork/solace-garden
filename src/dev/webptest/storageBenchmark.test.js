import 'fake-indexeddb/auto';
import Dexie from 'dexie';
import { afterEach, beforeEach, expect, it, vi } from 'vitest';
import { defaults } from './benchmark.js';
import { createMediaStore, databaseName } from './mediaStore.js';
import { importBatch, measure, newSession, statistics, summarize } from './storageBenchmark.js';

const file = new File([Uint8Array.of(255, 216, 255)], 'photo.jpg');
const webp = new Blob(['RIFF1234WEBP'], { type: 'image/webp' });
const fallback = new Blob(['PNG'], { type: 'image/png' });
let store, session, abort, encode, close;
const run = (files, progress = vi.fn()) => importBatch(store, session, files, defaults, abort.signal, progress);

beforeEach(() => {
	store = createMediaStore();
	session = newSession();
	abort = new AbortController();
	close = vi.fn();
	encode = vi.fn(callback => callback(webp));
	vi.stubGlobal('createImageBitmap', vi.fn(async () => ({ width: 3000, height: 2000, close })));
	vi.stubGlobal('document', { createElement: () => ({
		getContext: () => ({ drawImage: vi.fn() }), toBlob: encode,
	}) });
});

afterEach(async () => {
	store.close();
	await Dexie.delete(databaseName);
	vi.unstubAllGlobals();
});

it('stores independent variants and metadata, accumulates across sessions and deletes only benchmark records', async () => {
	await run([file]);
	store.close();
	store = createMediaStore();
	const [first] = await store.list();
	expect(first).toMatchObject({ name: file.name, display: { width: 1920 }, thumbnail: { width: 256 } });
	expect(encode).toHaveBeenCalledWith(expect.any(Function), 'image/webp', 0.8);
	await run([file]);
	expect(statistics(await store.list())).toEqual({ count: 2, totalBytes: 48, displayBytes: 24, thumbnailBytes: 24 });
	for (const variant of ['display', 'thumbnail']) {
		const blob = await measure(session, variant + 'Read', first, () => store.read(first.id, variant));
		expect(await blob.text()).toBe('RIFF1234WEBP');
	}
	await measure(session, 'delete', first, () => store.remove(first.id));
	const [other] = await store.list();
	expect(other.id).not.toBe(first.id);
	await measure(session, 'clear', null, () => store.clear());
	for (const { id } of [first, other]) {
		expect(await store.read(id, 'display')).toBeUndefined();
		expect(await store.read(id, 'thumbnail')).toBeUndefined();
	}
	expect(await store.list()).toEqual([]);
	expect(await Dexie.getDatabaseNames()).toEqual(['solace-media-benchmark']);
	expect(summarize(session)).toMatchObject({ saved: 2, timings: {
		write: { samples: 2 }, thumbnailEncode: { samples: 2 }, displayEncode: { samples: 2 },
		displayRead: { samples: 1 }, thumbnailRead: { samples: 1 }, delete: { samples: 1 }, clear: { samples: 1 },
	} });
	expect(JSON.parse(JSON.stringify(session)).operations[0].id).toBe(first.id);
});

it('rolls back both metadata and display if the thumbnail cannot be cloned', async () => {
	await expect(store.save({ name: 'broken' }, { display: webp, thumbnail: () => {} })).rejects.toThrow();
	expect(await store.list()).toEqual([]);
	expect(await store.read(1, 'display')).toBeUndefined();
});

it('continues sequentially after invalid inputs, fallback output and a quota failure', async () => {
	encode.mockImplementationOnce(callback => callback(webp)).mockImplementationOnce(callback => callback(fallback));
	vi.spyOn(store, 'save').mockRejectedValueOnce(new Error('quota'));
	const progress = vi.fn();
	const batch = await run([new File([], 'bad.raw'), file, file, file], progress);
	expect(batch).toMatchObject({ saved: 1, failed: 3, unprocessed: 0 });
	expect(batch.files[1].error).toContain('image/png');
	expect(batch.files[2].error).toContain('quota');
	expect(close).toHaveBeenCalledTimes(3);
	expect(close.mock.invocationCallOrder[0]).toBeLessThan(createImageBitmap.mock.invocationCallOrder[1]);
	expect(await store.list()).toHaveLength(1);
	expect(progress).toHaveBeenLastCalledWith(3, file.name);
});

it('discards an interrupted pair and retains earlier commits', async () => {
	encode.mockImplementationOnce(callback => callback(webp))
		.mockImplementationOnce(callback => callback(webp))
		.mockImplementationOnce(callback => { abort.abort(); callback(webp); });
	const batch = await run([file, file, file]);
	expect(batch).toMatchObject({ saved: 1, cancelled: true, failed: 0, unprocessed: 2 });
	expect(await store.list()).toHaveLength(1);
	expect(close).toHaveBeenCalledTimes(2);
});

it('counts an in-flight commit before stopping the queue', async () => {
	const save = store.save;
	vi.spyOn(store, 'save').mockImplementation((...args) => {
		abort.abort();
		return save(...args);
	});
	expect(await run([file, file])).toMatchObject({ saved: 1, cancelled: true, unprocessed: 1 });
	expect(await store.list()).toHaveLength(1);
});
