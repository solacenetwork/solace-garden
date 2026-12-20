import { readFile } from 'node:fs/promises';
import { beforeAll, expect, it } from 'vitest';
import fixture from '../../../tests/fixtures/sample-data.json';
import { exportBackup } from './export.js';
import { extractBackupArchive } from './extract.js';
import { BackupValidator, inspectBackup, validateForRestore } from './validator.js';
import { writeBackupZip } from './zip.js';

const stores = fixture.origins[0].indexedDB.find(db => db.stores.some(store => store.name === 'gardens')).stores;
const dataset = Object.fromEntries(stores.map(({ name, records }) => [name, records.map(record => record.value)]));
it('validates the binary fixture against the canonical collection', async () => {
	const archive = new Blob([await readFile('tests/fixtures/octet.sga')]);
	const { report, dataset: restored } = await validateForRestore(archive);
	expect(report.errors).toEqual([]);
	expect(report.warnings.map(issue => issue.code)).toEqual(['STALE_TEMPLATE_LOCATION']);
	expect(report.statistics.totalRecords).toBe(239);
	expect(restored).toEqual(dataset);
	expect(report.manifest.collectionId).toBe(dataset.collection[0].collectionId);
	expect(report.manifest.collectionName).toBe(dataset.collection[0].collectionName);
});

const encode = value => new TextEncoder().encode(JSON.stringify(value));
const decode = bytes => JSON.parse(new TextDecoder().decode(bytes));
const generate = dataset => exportBackup({ snapshot: { dataset }, storage: { getItem: () => 'false' } });
let canonical, original;
beforeAll(async () => {
	canonical = await generate(dataset);
	original = (await extractBackupArchive(canonical.blob)).members;
});

// Rebuild the ZIP so CRC and container checks pass even for malformed payloads.
async function change(edit) {
	const members = new Map(original);
	const manifest = decode(members.get('manifest.json'));
	edit(manifest, members);
	if (members.get('manifest.json') === original.get('manifest.json')) members.set('manifest.json', encode(manifest));
	return writeBackupZip([...members].map(([path, bytes]) => ({ path, bytes })));
}

function replaceRecords(path, edit) {
	return change((manifest, members) => {
		const records = decode(members.get(path));
		edit(records);
		const bytes = encode(records);
		const file = manifest.files.find(entry => entry.path === path);
		manifest.storage.dataBytes += bytes.length - file.bytes;
		manifest.storage.totalBytes = manifest.storage.dataBytes;
		Object.assign(file, { bytes: bytes.length, recordCount: records.length });
		members.set(path, bytes);
	});
}

it('validates a renamed canonical export with measured inventory and nonfatal warnings', async () => {
	const file = new File([canonical.blob], 'backup.txt', { type: 'text/plain' });
	const report = await BackupValidator.validate(file);
	expect(report).toMatchObject({ valid: true, formatVersion: 1, errors: [], manifest: canonical.manifest,
		statistics: { archiveBytes: file.size, payloadBytes: canonical.statistics.payloadBytes, totalRecords: 239 },
		configuration: { preferences: { showWelcomeAtStartup: false } },
		warnings: [{ category: 'dataset', code: 'STALE_TEMPLATE_LOCATION', path: 'data/gardenTemplates.json',
			recordId: expect.any(String), referenceId: expect.any(String) }] });
	expect(report.inventory).toHaveLength(12);
	expect(report.inventory).toEqual(expect.arrayContaining(canonical.manifest.files));
	expect(report.statistics.extractedBytes).toBe(report.statistics.payloadBytes + original.get('manifest.json').length);
	expect(JSON.stringify(report)).not.toContain(dataset.notes[0].text);
	expect(await BackupValidator.isValid(file)).toBe(true);
});

it('accepts a minimal export with empty arrays and no warnings', async () => {
	const empty = Object.fromEntries(Object.keys(dataset).map(store => [store, []]));
	const { blob } = await generate({ ...empty, collection: dataset.collection, gardenTypes: dataset.gardenTypes,
		locations: dataset.locations.filter(location => location.isSystemDefault) });
	expect(await BackupValidator.validate(blob)).toMatchObject({ valid: true, warnings: [], statistics: { totalRecords: 9 } });
});

it.each([
	['INVALID_BACKUP_APPLICATION', m => { m.application = 'another-app'; }],
	['UNSUPPORTED_BACKUP_VERSION', m => { m.formatVersion = 2; }],
	['INVALID_BACKUP_INVENTORY', m => m.files.pop()],
	['BACKUP_STORAGE_MISMATCH', m => m.storage.totalBytes++],
	['INVALID_JSON', (_, files) => files.set('manifest.json', encode('x').slice(1))],
])('reports manifest error %s', async (code, edit) => {
	const blob = await change(edit);
	const report = await BackupValidator.validate(blob);
	expect(report).toMatchObject({ valid: false, errors: [{ category: 'manifest', path: 'manifest.json', code }] });
	if (code === 'UNSUPPORTED_BACKUP_VERSION') expect(report.formatVersion).toBe(2);
	expect(await BackupValidator.isValid(blob)).toBe(false);
});

it.each([
	['INVALID_UTF8', 'data/notes.json', Uint8Array.of(91, 34, 255, 34, 93)],
	['INVALID_JSON', 'data/notes.json', new TextEncoder().encode('["private content"')],
	['REQUIRED_BACKUP_STORE', 'data/notes.json', encode({})],
	['INVALID_PORTABLE_PREFERENCES', 'solace.config.json', encode({ preferences: { showWelcomeAtStartup: 1 } })],
	['INVALID_PORTABLE_CONFIGURATION', 'solace.config.json', encode({ activeDatabase: 'unsafe' })],
])('reports %s without disclosing member text', async (code, path, bytes) => {
	const blob = await change((_, files) => files.set(path, bytes));
	const report = await BackupValidator.validate(blob);
	expect(report).toMatchObject({ valid: false, errors: [{ path, code }] });
	expect(JSON.stringify(report)).not.toContain('private content');
});

it.each(['bytes', 'recordCount'])('checks observed %s independently of consistent manifest totals', async field => {
	const path = 'data/notes.json';
	const blob = await change((manifest, members) => {
		if (field === 'bytes') members.set(path, new Uint8Array([...members.get(path), 32]));
		else manifest.files.find(file => file.path === path).recordCount++;
	});
	const report = await BackupValidator.validate(blob);
	expect(report).toMatchObject({ valid: false, errors: [{ code: 'BACKUP_PAYLOAD_MISMATCH', category: 'metadata', path, field: path + '.' + field }] });
	expect(report.inventory.find(file => file.path === path)[field]).not.toBe(report.manifest.files.find(file => file.path === path)[field]);
});

it('distinguishes inspection from record and relationship validation', async () => {
	const blob = await replaceRecords('data/notes.json', records => {
		records[0].gardenId = '550e8400-e29b-41d4-a716-446655440000';
		records.push(records[0]);
		records.push(null);
	});
	const header = await inspectBackup(blob, { manifestOnly: true });
	expect(header.configuration).toBeUndefined();
	expect(header.formatVersion).toBe(1);
	const inspection = await inspectBackup(blob);
	expect(inspection.valid).toBeUndefined();
	expect(inspection.errors).toEqual([]);
	expect(inspection.configuration).toBeDefined();
	const report = await BackupValidator.validate(blob);
	expect(report.valid).toBe(false);
	expect(report.errors).toEqual(expect.arrayContaining([
		expect.objectContaining({ code: 'DUPLICATE_PRIMARY_KEY', path: 'data/notes.json' }),
		expect.objectContaining({ code: 'MISSING_GARDEN_ASSOCIATION', index: 0 }),
		expect.objectContaining({ store: 'notes', index: 30 }),
	]));
	expect(report.warnings[0].code).toBe('STALE_TEMPLATE_LOCATION');
});

it('preserves recoverable draft warnings and multibyte payload sizes', async () => {
	const blob = await replaceRecords('data/drafts.json', records => {
		const draft = records.find(record => record.kind === 'note');
		draft.text = '🌱 café';
		draft.gardenId = '550e8400-e29b-41d4-a716-446655440000';
	});
	const report = await BackupValidator.validate(blob);
	expect(report.valid).toBe(true);
	expect(report.warnings.map(issue => issue.code)).toContain('UNAVAILABLE_DRAFT_GARDEN');
});

it.each([inspectBackup, BackupValidator.validate])('requires admission before exposing previews', async check => {
	const report = await check(canonical.blob, { limits: { archiveBytes: 12 } });
	expect(report.errors).toMatchObject([{ category: 'archive', code: 'ARCHIVE_TOO_LARGE' }]);
	expect(report.manifest).toBeUndefined();
	const corrupt = await check(new Blob(['not a ZIP']));
	expect(corrupt.errors[0].code).toBe('INVALID_ARCHIVE');
});

it.each([inspectBackup, BackupValidator.validate, BackupValidator.isValid])('propagates cancellation without reporting corruption', async check => {
	const controller = new AbortController();
	const reason = new Error('stop');
	const pending = check(canonical.blob, { signal: controller.signal });
	controller.abort(reason);
	await expect(pending).rejects.toBe(reason);
	await expect(check(canonical.blob, { signal: controller.signal })).rejects.toBe(reason);
});
