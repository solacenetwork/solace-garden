import Dexie from 'dexie';
import { IDBFactory, IDBKeyRange } from 'fake-indexeddb';
import { expect, it, vi } from 'vitest';
import { BlobReader, ZipReader, Uint8ArrayWriter } from '@zip.js/zip.js/lib/zip-core-native.js';
import fixture from '../../../tests/fixtures/sample-data.json';
import { DEVICE_NAME_KEY } from '../devicePreference.js';
import { getBuildInfo } from '../../buildInfo.js';
import { createGardenDatabase } from '../../storage/dexie/gardenDatabase.js';
import { createBackupSnapshotSource } from '../../storage/dexie/backupSnapshot.js';
import { initializeDexieStorage } from '../../storage/dexie/initializeDexieStorage.js';
import { BACKUP_DEFINITION } from './definition.js';
import { exportBackup } from './export.js';
import { extractBackupArchive } from './extract.js';
import { formatBackupFilename } from './filename.js';
import { verifyBackupPayloadMetadata } from './manifest.js';
import { writeBackupZip, BACKUP_ZIP_OPTIONS } from './zip.js';

const payloadStores = BACKUP_DEFINITION.payloads.filter(({ store }) => store).map(({ store }) => store);
const stores = [...payloadStores, 'collection'];
const canonical = () => structuredClone(Object.fromEntries(fixture.origins[0].indexedDB.find(({ stores }) =>
	stores.some(({ name }) => name === 'gardens')).stores.map(({ name, records }) => [name, records.map(({ value }) => value)])));
const minimal = () => Object.fromEntries(Object.entries(canonical()).map(([store, records]) =>
	[store, ['collection', 'gardenTypes'].includes(store) ? records : store === 'locations' ? records.filter(({ isSystemDefault }) => isSystemDefault) : []]));
const instant = new Date('2026-12-03T02:03:04.567Z');
const options = { now: () => instant, storage: { getItem: () => null } };

async function withSource(run, dataset = canonical()) {
	const indexedDB = new IDBFactory();
	const db = createGardenDatabase('snapshot-test', { indexedDB, IDBKeyRange });
	try {
		await db.open();
		await db.transaction('rw', stores, () => Promise.all(stores.map((store) => db.table(store).bulkAdd(dataset[store]))));
		await run(db, createBackupSnapshotSource(db), indexedDB);
	} finally { await db.delete(); }
}

it('captures the canonical dataset detached, read-only, without opening or closing storage', async () => {
	await withSource(async (db, source, indexedDB) => {
		const before = canonical();
		const open = vi.spyOn(indexedDB, 'open');
		const transaction = vi.spyOn(db, 'transaction');
		const captured = await source.capture();
		expect(transaction).toHaveBeenCalledExactlyOnceWith('r', stores, expect.any(Function));
		const result = await exportBackup({ source, ...options });
		expect(result.statistics).toMatchObject({ totalRecords: 240, payloadBytes: 105319, zipBytes: 107583 });
		expect(result.warnings).toMatchObject([{ code: 'STALE_TEMPLATE_LOCATION' }]);
		expect(open).not.toHaveBeenCalled();
		expect(await indexedDB.databases()).toHaveLength(1);
		expect(db.isOpen()).toBe(true);
		for (const store of stores) expect(await db.table(store).toArray()).toEqual(captured.dataset[store]);
		expect(captured.dataset.drafts).toHaveLength(18);
		expect(new Set(captured.dataset.drafts.map(({ kind }) => kind))).toEqual(new Set(['garden', 'note']));
		await db.notes.update(before.notes[0].id, { text: 'subsequent edit' });
		expect(captured.dataset.notes.find(({ id }) => id === before.notes[0].id).text).toBe(before.notes[0].text);
	});
});

it('observes a coordinated multi-store write as one complete state', async () => {
	await withSource(async (db, source) => {
		let capture;
		const note = (await db.notes.toArray())[0];
		const garden = (await db.gardens.toArray())[0];
		await db.transaction('rw', ['notes', 'gardens'], async () => {
			await db.notes.update(note.id, { text: 'atomic after' });
			// escape the ambient transaction: queue an independent snapshot while
			// the write is between its two updates, with no timers or external waits.
			Dexie.ignoreTransaction(() => { capture = source.capture(); });
			await db.gardens.update(garden.id, { name: 'atomic after' });
		});
		const { dataset } = await capture;
		expect(dataset.notes.find(({ id }) => id === note.id).text).toBe('atomic after');
		expect(dataset.gardens.find(({ id }) => id === garden.id).name).toBe('atomic after');
	});
});

it('fails safely on unavailable, closed, uninitialized or incompatible sources', async () => {
	await expect(createBackupSnapshotSource().capture()).rejects.toMatchObject({ code: 'STORAGE_OPERATION_FAILED' });
	await withSource(async (db, source, indexedDB) => {
		await expect(source.capture()).rejects.toMatchObject({ code: 'STORAGE_OPERATION_FAILED' });
		expect(await db.locations.count()).toBe(0);
		db.close();
		const open = vi.spyOn(indexedDB, 'open');
		await expect(source.capture()).rejects.toMatchObject({ code: 'STORAGE_OPERATION_FAILED' });
		expect(open).not.toHaveBeenCalled();
	}, Object.fromEntries(stores.map((store) => [store, []])));
	const db = new Dexie('incompatible', { indexedDB: new IDBFactory(), IDBKeyRange });
	try {
		db.version(1).stores({ notes: 'id' });
		await db.open();
		await expect(createBackupSnapshotSource(db).capture()).rejects.toMatchObject({ code: 'STORAGE_OPERATION_FAILED' });
		expect(db.verno).toBe(1);
		expect(db.tables.map(({ name }) => name)).toEqual(['notes']);
	} finally { await db.delete(); }
});

it('exposes the adapter only from a ready session and leaves the control pointer unchanged', async () => {
	const dependencies = { indexedDB: new IDBFactory(), IDBKeyRange };
	const session = await initializeDexieStorage({ dependencies });
	try {
		expect(session.status).toBe('ready');
		const control = new Dexie('solace-config', dependencies);
		await control.open();
		try {
			const before = await control.table('configuration').toArray();
			const result = await exportBackup({ source: session.backupSnapshotSource, ...options });
			expect(result.statistics.totalRecords).toBe(9);
			expect(await control.table('configuration').toArray()).toEqual(before);
		} finally { await control.delete(); }
	} finally {
		session.close();
		await new Dexie(session.databaseName, dependencies).delete();
	}
});

it('extracts the complete minimal export including empty stores and accounts for every member byte', async () => {
	const dataset = minimal();
	const { blob, manifest, statistics } = await exportBackup({ snapshot: { dataset }, ...options });
	const { members, archiveBytes, extractedBytes } = await extractBackupArchive(blob);
	const encode = value => new TextEncoder().encode(JSON.stringify(value));
	const expected = new Map([
		['manifest.json', encode(manifest)],
		['solace.config.json', encode({ preferences: { showWelcomeAtStartup: true } })],
		...payloadStores.map(store => [`data/${store}.json`, encode(dataset[store])]),
	]);
	expect(members).toEqual(expected);
	expect(archiveBytes).toBe(blob.size);
	expect(extractedBytes).toBe(statistics.payloadBytes + expected.get('manifest.json').byteLength);
});

it.each([true, false, null])('round-trips exact bytes, records and ZIP profile with Welcome %s', async (preference) => {
	const dataset = canonical();
	dataset.notes[0].text = '雪 🌱 café';
	const original = structuredClone(dataset);
	const result = await exportBackup({ snapshot: { dataset }, ...options, storage: { getItem: key => key === DEVICE_NAME_KEY || preference === null ? null : String(preference) } });
	expect(dataset).toEqual(original);
	expect(result.filename).toBe(formatBackupFilename(instant));
	expect(result.manifest).not.toHaveProperty('sourceDeviceName');
	expect(result.manifest.exportedAt).toBe(instant.toISOString());
	expect(result.manifest.appVersion).toBe(getBuildInfo().version);
	expect(result.blob.type).toBe('application/zip');
	const extracted = await extractBackupArchive(result.blob);
	const reader = new ZipReader(new BlobReader(result.blob), { useWebWorkers: false, strictness: 'strict', checkSignature: true, checkOverlappingEntry: true, checkLocalDirectory: true });
	try {
		const entries = await reader.getEntries();
		const paths = ['manifest.json', ...BACKUP_DEFINITION.payloads.map(({ path }) => path)];
		expect(entries.map(({ filename }) => filename)).toEqual(paths);
		expect(new Set(entries.map(({ filename }) => filename)).size).toBe(12);
		const actualFiles = [];
		let end = 0;
		for (const entry of entries) {
			const bytes = await entry.getData(new Uint8ArrayWriter(), { checkSignature: true, checkOverlappingEntry: true });
			expect(entry.rawFilename).toEqual(new TextEncoder().encode(entry.filename));
			expect(extracted.members.get(entry.filename)).toEqual(bytes);
			expect(entry).toMatchObject({ version: 10, versionMadeBy: 768, rawBitFlag: 0, extraFieldLength: 0,
				internalFileAttributes: 0, externalFileAttributes: 0x81a40000, comment: '', unixMode: 0o100644 });
			expect(entry).toMatchObject({ compressionMethod: 0, encrypted: false, directory: false, compressedSize: bytes.length, uncompressedSize: bytes.length });
			expect(entry.bitFlag.dataDescriptor).toBe(false);
			expect(entry.extraFieldZip64).toBeUndefined();
			expect(entry.zip64).toBe(false);
			expect(entry.diskNumberStart).toBe(0);
			expect(entry.offset).toBe(end);
			expect(entry.localDirectory.rawFilename).toEqual(entry.rawFilename);
			expect(entry.localDirectory.crc32).toBe(entry.crc32);
			expect(entry.localDirectory.compressedSize).toBe(bytes.length);
			end = entry.localDirectory.dataOffset + bytes.length;
			const value = entry.filename === 'manifest.json' ? result.manifest : entry.filename === 'solace.config.json' ?
				{ preferences: { showWelcomeAtStartup: preference ?? true } } : dataset[BACKUP_DEFINITION.payloads.find(({ path }) => path === entry.filename).store];
			expect(bytes).toEqual(new TextEncoder().encode(JSON.stringify(value)));
			expect(JSON.parse(new TextDecoder().decode(bytes))).toEqual(value);
			if (entry.filename !== 'manifest.json') actualFiles.push({ path: entry.filename, bytes: bytes.length, ...(Array.isArray(value) ? { recordCount: value.length } : {}) });
		}
		expect(end).toBe(reader.directoryOffset);
		verifyBackupPayloadMetadata(result.manifest, actualFiles);
		expect(reader.warnings).toEqual([]);
		expect(result.statistics.zipBytes).toBe(result.blob.size);
	} finally { await reader.close(); }
});

it('exports empty user stores and includes all system records', async () => {
	await withSource(async (db, source) => {
		const snapshot = await source.capture();
		const result = await exportBackup({ snapshot, ...options });
		expect(result.statistics.totalRecords).toBe(9);
		expect(result.warnings).toEqual([]);
		for (const store of ['gardens', 'notes', 'drafts', 'listItems', 'gardenTemplates', 'media', 'gardenMedia', 'tags']) {
			expect(result.manifest.files.find(({ path }) => path === `data/${store}.json`)).toMatchObject({ bytes: 2, recordCount: 0 });
		}
	}, minimal());
});

it('invalid records prevent writer invocation and expose structured issues', async () => {
	const dataset = canonical();
	dataset.notes[0].id = 'invalid';
	const writeZip = vi.fn();
	await expect(exportBackup({ snapshot: { dataset }, writeZip, ...options })).rejects.toMatchObject({ code: 'INVALID_BACKUP_DATASET', errors: expect.any(Array) });
	expect(writeZip).not.toHaveBeenCalled();
});

it.each([undefined, NaN, Infinity, -0, new Date(), new Map(), 1n, () => {}, Symbol('x')])('rejects lossy JSON values %s', async (value) => {
	const dataset = canonical();
	dataset.notes[0].extra = value;
	await expect(exportBackup({ snapshot: { dataset }, ...options })).rejects.toMatchObject({ code: 'NON_JSON_BACKUP_VALUE' });
});

it.each(['constructor', 'add', 'close'])('does not return partial output on writer %s failure', async (stage) => {
	const failure = new Error(stage);
	const createWriter = vi.fn((output, config) => {
		expect(config).toMatchObject(BACKUP_ZIP_OPTIONS);
		if (stage === 'constructor') throw failure;
		return { add: async () => { if (stage === 'add') throw failure; }, close: async () => { throw failure; } };
	});
	await expect(writeBackupZip([{ path: 'test', bytes: new Uint8Array([1]) }], { createWriter })).rejects.toBe(failure);
});

it('cancels before capture and between entries; forwards the signal', async () => {
	const controller = new AbortController();
	controller.abort();
	const source = { capture: vi.fn() };
	await expect(exportBackup({ source, signal: controller.signal })).rejects.toMatchObject({ name: 'AbortError' });
	expect(source.capture).not.toHaveBeenCalled();
	const active = new AbortController();
	const close = vi.fn();
	const add = vi.fn(async (path, reader, options) => {
		expect(options.signal).toBe(active.signal);
		active.abort();
	});
	await expect(writeBackupZip([{ path: 'a', bytes: new Uint8Array([1]) }, { path: 'b', bytes: new Uint8Array([2]) }], {
		signal: active.signal, createWriter: () => ({ add, close }),
	})).rejects.toMatchObject({ name: 'AbortError' });
	expect(add).toHaveBeenCalledTimes(1);
	expect(close).not.toHaveBeenCalled();
});

it('propagates in-flight zip.js cancellation and rejects cancelled finalization', async () => {
	const controller = new AbortController();
	const { ZipWriter } = await import('@zip.js/zip.js/lib/zip-core-native.js');
	await expect(writeBackupZip([{ path: 'data', bytes: new Uint8Array(262144) }], {
		signal: controller.signal,
		createWriter: (output, options) => {
			const writer = new ZipWriter(output, options);
			return { add: (path, reader, entryOptions) => writer.add(path, reader, {
				...entryOptions, onprogress: () => controller.abort(),
			}), close: (...args) => writer.close(...args) };
		},
	})).rejects.toMatchObject({ name: 'AbortError' });
	const finalizing = new AbortController();
	await expect(writeBackupZip([], {
		signal: finalizing.signal,
		createWriter: () => ({ close: async () => { finalizing.abort(); return new Blob(); } }),
	})).rejects.toMatchObject({ name: 'AbortError' });
});

it.each(['sparse', 'extended', 'cycle', 'symbol', 'getter', 'hidden'])('rejects non-JSON %s structure', async (kind) => {
	const dataset = canonical();
	if (kind === 'sparse') delete dataset.notes[0];
	if (kind === 'extended') dataset.notes.extra = true;
	if (kind === 'cycle') dataset.notes[0].extra = dataset;
	if (kind === 'symbol') dataset[Symbol('extra')] = true;
	if (kind === 'getter') Object.defineProperty(dataset, 'extra', { enumerable: true, get: () => true });
	if (kind === 'hidden') Object.defineProperty(dataset, 'extra', { value: true });
	await expect(exportBackup({ snapshot: { dataset }, ...options })).rejects.toMatchObject({ code: 'NON_JSON_BACKUP_VALUE' });
});

it('applies inclusive export limits including manifest bytes and ZIP overhead', async () => {
	const input = { snapshot: { dataset: minimal() }, ...options };
	const { blob, manifest } = await exportBackup(input);
	const extractedBytes = manifest.storage.dataBytes + new TextEncoder().encode(JSON.stringify(manifest)).length;
	await exportBackup({ ...input, limits: { archiveBytes: blob.size, extractedBytes } });
	const writeZip = vi.fn();
	await expect(exportBackup({ ...input, writeZip, limits: { extractedBytes: extractedBytes - 1 } }))
		.rejects.toMatchObject({ code: 'EXTRACTED_TOO_LARGE', path: 'manifest.json' });
	expect(writeZip).not.toHaveBeenCalled();
	await expect(exportBackup({ ...input, limits: { archiveBytes: blob.size - 1 } }))
		.rejects.toMatchObject({ code: 'ARCHIVE_TOO_LARGE' });
});
