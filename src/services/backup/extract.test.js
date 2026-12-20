import { afterEach, beforeAll, expect, it, vi } from 'vitest';
import { ZipReader } from '@zip.js/zip.js/lib/zip-core-native.js';
import { BACKUP_DEFINITION } from './definition.js';
import { extractBackupArchive } from './extract.js';
import { writeBackupZip } from './zip.js';

const paths = [BACKUP_DEFINITION.manifestPath, ...BACKUP_DEFINITION.payloads.map(file => file.path)];
const members = paths.map((path, index) => ({ path, bytes: Uint8Array.of(index, 255) }));
const extractedBytes = members.reduce((total, member) => total + member.bytes.length, 0);
let blob, original, central, footer;
beforeAll(async () => {
	blob = await writeBackupZip(members);
	original = new Uint8Array(await blob.arrayBuffer());
	footer = original.length - 22;
	central = new DataView(original.buffer).getUint32(footer + 16, true);
});
afterEach(() => vi.restoreAllMocks());

function mutate(edit) {
	const bytes = original.slice();
	edit(bytes, new DataView(bytes.buffer));
	return new Blob([bytes]);
}

it('accepts opaque bytes regardless of filename or MIME and closes on success', async () => {
	const close = vi.spyOn(ZipReader.prototype, 'close');
	const file = new File([blob], 'renamed.txt', { type: 'text/plain' });
	const limits = { archiveBytes: blob.size, extractedBytes };
	const result = await extractBackupArchive(file, { limits });
	expect(result).toEqual({ ...limits, members: new Map(members.map(({ path, bytes }) => [path, bytes])) });
	expect(close).toHaveBeenCalledOnce();
});

it('caps input before reads and aggregate declarations before extraction', async () => {
	const slice = vi.spyOn(blob, 'slice');
	await expect(extractBackupArchive(blob, { limits: { archiveBytes: blob.size - 1 } }))
		.rejects.toMatchObject({ code: 'ARCHIVE_TOO_LARGE' });
	expect(slice).not.toHaveBeenCalled();
	await expect(extractBackupArchive(blob, { limits: { extractedBytes: extractedBytes - 1 } }))
		.rejects.toMatchObject({ code: 'EXTRACTED_TOO_LARGE', path: paths.at(-1) });
	const huge = mutate((_, view) => {
		for (const field of [20, 24]) view.setUint32(central + field, 200_000_000, true);
	});
	await expect(extractBackupArchive(huge)).rejects.toMatchObject({ code: 'EXTRACTED_TOO_LARGE' });
});

it.each([
	['disk number', b => b[footer + 4]++],
	['disk count', b => b[footer + 8]--],
	['total count', b => b[footer + 10]++],
	['directory offset', b => b[footer + 16]--],
	['ZIP64', b => b.fill(255, footer + 12, footer + 16)],
	['bad central signature', b => b[central]++],
	['traversal', b => b.set([46, 46, 47], central + 46)],
	['case change', b => b[central + 46] -= 32],
	['non-ASCII', b => b[central + 46] = 255],
	['local name', b => b[30]++],
	['local flag', b => b[6] = 16],
	['local version', b => b[4]++],
	['local timestamp', b => b[10]++],
	['local extra', b => b[28]++],
	['zeroed local sizes and CRC', b => b.fill(0, 14, 26)],
	['descriptor', b => b[central + 8] = 8],
	['encryption', b => b[central + 8] = 1],
	['UTF-8 flag', b => b[central + 9] = 8],
	['DEFLATE', b => b[central + 10] = 8],
	['unequal STORE sizes', b => b[central + 20]++],
	['central extra', b => b[central + 30]++],
	['comment', b => b[central + 32]++],
	['symlink', b => b[central + 41] = 0xa1],
	['directory', b => b[central + 41] = 0x41],
	['overlap', b => b[central + 46 + paths[0].length + 42]--],
	['gap', b => { for (const i of [18, 22, central + 20, central + 24]) b[i]--; }],
])('rejects %s', async (_, edit) => {
	await expect(extractBackupArchive(mutate(edit))).rejects.toMatchObject({ name: 'BackupArchiveError' });
});

it('rejects missing, extra, duplicate, truncated and wrapped archives', async () => {
	const duplicate = mutate(b => {
		const from = central + 46;
		const index = paths.findIndex((path, i) => paths.slice(0, i).some(other => other.length === path.length));
		const path = paths.slice(0, index).find(other => other.length === paths[index].length);
		b.set(new TextEncoder().encode(path), from + paths.slice(0, index).reduce((n, p) => n + 46 + p.length, 0));
	});
	for (const bad of [duplicate, await writeBackupZip(members.slice(1)), await writeBackupZip([...members, { path: 'extra', bytes: new Uint8Array() }]),
		blob.slice(0, -1), new Blob(['prefix', blob]), new Blob([blob, 'suffix']), new Blob(['invalid'])]) {
		await expect(extractBackupArchive(bad)).rejects.toMatchObject({ name: 'BackupArchiveError' });
	}
});

it('detects payload corruption and closes on failure', async () => {
	const close = vi.spyOn(ZipReader.prototype, 'close');
	await expect(extractBackupArchive(mutate(b => b[central - 1]++)))
		.rejects.toMatchObject({ code: 'CRC_MISMATCH', path: paths.at(-1) });
	expect(close).toHaveBeenCalledOnce();
});

it('rejects a complete unlisted local record before an otherwise correct directory', async () => {
	const record = original.slice(0, 30 + paths[0].length + 2);
	const adjusted = mutate((_, view) => view.setUint32(footer + 16, central + record.length, true));
	const hidden = new Blob([adjusted.slice(0, central), record, adjusted.slice(central)]);
	await expect(extractBackupArchive(hidden)).rejects.toMatchObject({ code: 'INVALID_ARCHIVE' });
});

// STORE normally makes short/long output impossible after preflight. Exercise
// the independent sink guard by substituting only the final entry's data call.
function substituteLastRead(read) {
	const enumerate = ZipReader.prototype.getEntriesGenerator;
	vi.spyOn(ZipReader.prototype, 'getEntriesGenerator').mockImplementation(async function* () {
		for await (const entry of enumerate.call(this)) {
			if (entry.filename === paths.at(-1)) {
				const getData = entry.getData;
				entry.getData = (sink, options) => options.checkOverlappingEntryOnly ?
					getData(sink, options) : read(sink.getWriter(), options);
			}
			yield entry;
		}
	});
}

it.each([[1, extractedBytes, 'INVALID_ARCHIVE'], [3, extractedBytes + 1, 'INVALID_ARCHIVE'], [3, extractedBytes, 'EXTRACTED_TOO_LARGE']])(
	'checks actual output of %i bytes against member and aggregate limit %i', async (length, extractedBytes, code) => {
		substituteLastRead(writer => writer.write(new Uint8Array(length)));
		await expect(extractBackupArchive(blob, { limits: { extractedBytes } }))
			.rejects.toMatchObject({ code, path: paths.at(-1) });
	});

it('preserves cancellation before opening and during extraction, releasing the reader', async () => {
	const close = vi.spyOn(ZipReader.prototype, 'close');
	const reason = new Error('cancelled');
	await expect(extractBackupArchive(blob, { signal: AbortSignal.abort(reason) })).rejects.toBe(reason);
	expect(close).not.toHaveBeenCalled();
	const controller = new AbortController();
	const read = vi.fn((writer) => {
		controller.abort(reason);
		return writer.write(new Uint8Array(2));
	});
	substituteLastRead(read);
	await expect(extractBackupArchive(blob, { signal: controller.signal })).rejects.toBe(reason);
	expect(read).toHaveBeenCalledWith(expect.anything(), expect.objectContaining({ signal: controller.signal, checkCrc32: true }));
	expect(close).toHaveBeenCalledOnce();
});
