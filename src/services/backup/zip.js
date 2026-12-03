import { ZipWriter, BlobWriter, Uint8ArrayReader } from '@zip.js/zip.js/lib/zip-core-native.js';

export const BACKUP_ZIP_OPTIONS = Object.freeze({
	level: 0,
	compressionMethod: 0,
	useWebWorkers: false,
	zip64: false,
	dataDescriptor: false,
	bufferedWrite: true,
	keepOrder: true,
	extendedTimestamp: false,
	password: undefined,
	zipCrypto: false,
});

export async function writeBackupZip(members, { signal, createWriter = (output, options) => new ZipWriter(output, options) } = {}) {
	signal?.throwIfAborted();
	const output = new BlobWriter('application/zip');
	try {
		const writer = createWriter(output, { ...BACKUP_ZIP_OPTIONS, signal });
		for (const { path, bytes } of members) {
			signal?.throwIfAborted();
			await writer.add(path, new Uint8ArrayReader(bytes), { signal, directory: false });
		}
		signal?.throwIfAborted();
		const blob = await writer.close(undefined, { zip64: false, preventClose: false });
		signal?.throwIfAborted();
		return blob;
	} catch (error) {
		// No partial output escapes. add() releases its stream locks before rejecting.
		try { await output.writable.abort(error); } catch { /* Already closed or aborted. */ }
		signal?.throwIfAborted();
		throw error;
	}
}
