import { BlobReader, ERR_INVALID_CRC32, ZipReader } from '@zip.js/zip.js/lib/zip-core-native.js';
import { archiveLimits, BackupArchiveError, checkArchiveBytes, checkExtractedBytes } from './archiveLimits.js';
import { BACKUP_DEFINITION } from './definition.js';

const paths = new Set([BACKUP_DEFINITION.manifestPath, ...BACKUP_DEFINITION.payloads.map(file => file.path)]);
// Classic central headers plus exact ASCII names, without optional fields.
const directoryBytes = [...paths].reduce((sum, path) => sum + 46 + path.length, 0);
const footerBytes = 22;

function invalid(message, path) {
	throw new BackupArchiveError('INVALID_ARCHIVE', message, { path });
}

// zip.js can recover directory offsets and does not expose both disk counts.
// Require the exact classic footer before allowing a directory read.
async function checkFooter(blob) {
	if (blob.size < footerBytes + directoryBytes) invalid('Incomplete backup archive.');
	const footer = new DataView(await blob.slice(-footerBytes).arrayBuffer());
	const offset = blob.size - footerBytes - directoryBytes;
	if (footer.getUint32(0, true) !== 0x06054b50 || footer.getUint32(4, true) !== 0 ||
		footer.getUint16(8, true) !== paths.size || footer.getUint16(10, true) !== paths.size ||
		footer.getUint32(12, true) !== directoryBytes || footer.getUint32(16, true) !== offset ||
		footer.getUint16(20, true) !== 0) {
		invalid('Expected a single-volume ZIP with the exact backup directory and no comment.');
	}
	return offset;
}

function checkHeader(header, path) {
	if (header.rawFilename.length !== path.length ||
		!header.rawFilename.every((byte, index) => byte === path.charCodeAt(index))) {
		invalid('Unexpected raw ZIP filename.', path);
	}
	if (header.version !== 10 || header.rawBitFlag !== 0 || header.compressionMethod !== 0 ||
		header.extraFieldLength !== 0 || header.compressedSize !== header.uncompressedSize) {
		throw new BackupArchiveError('UNSUPPORTED_ENTRY', 'Expected a plain STORE entry without optional fields.', { path });
	}
}

async function admit(reader, offset, limits, signal) {
	const entries = new Map();
	let declared = 0;
	for await (const entry of reader.getEntriesGenerator()) {
		signal?.throwIfAborted();
		const path = entry.filename;
		if (!paths.has(path) || entries.has(path)) invalid('Unexpected or duplicate backup member.', path);
		checkHeader(entry, path);
		if (entry.diskNumberStart !== 0 || entry.zip64 || entry.encrypted || entry.directory || entry.symlink ||
			entry.versionMadeBy !== 0x0300 || entry.internalFileAttributes !== 0 ||
			entry.externalFileAttributes !== 0x81a40000 || entry.rawComment.length !== 0) {
			throw new BackupArchiveError('UNSUPPORTED_ENTRY', 'Unsupported ZIP member metadata.', { path });
		}
		declared += entry.uncompressedSize;
		checkExtractedBytes(declared, limits, path);
		entries.set(path, entry);
	}
	if (entries.size !== paths.size || reader.directoryOffset !== offset || reader.directoryLength !== directoryBytes ||
		reader.comment.length || reader.digitalSignature || reader.warnings.length) {
		invalid('Incomplete or ambiguous ZIP directory.');
	}

	let next = 0;
	for (const entry of [...entries.values()].sort((a, b) => a.offset - b.offset)) {
		signal?.throwIfAborted();
		const path = entry.filename;
		if (entry.offset !== next) invalid('Gap or overlap between ZIP members.', path);
		await readEntry(entry, undefined, { checkOverlappingEntryOnly: true, signal });
		const local = entry.localDirectory;
		checkHeader(local, path);
		if (local.crc32 !== entry.crc32 || local.uncompressedSize !== entry.uncompressedSize ||
			local.rawLastModDate !== entry.rawLastModDate || entry.warnings.length) {
			invalid('Local ZIP header disagrees with directory.', path);
		}
		next = local.dataOffset + entry.compressedSize;
	}
	if (next !== offset) invalid('Unexpected bytes before ZIP directory.');
	return entries;
}

async function readEntry(entry, sink, options) {
	try {
		await entry.getData(sink, { checkLocalDirectory: true, checkLocalFilename: true, ...options });
	} catch (cause) {
		if (cause instanceof BackupArchiveError) throw cause;
		const crc = cause.message === ERR_INVALID_CRC32;
		throw new BackupArchiveError(crc ? 'CRC_MISMATCH' : 'INVALID_ENTRY',
			crc ? 'Backup member failed CRC32 verification.' : 'Cannot read ZIP member.', { path: entry.filename, cause });
	}
}

// Return only complete CRC-verified bytes. JSON interpretation belongs to the caller.
export async function extractBackupArchive(blob, { limits, signal } = {}) {
	signal?.throwIfAborted();
	const bounds = archiveLimits(limits);
	if (!(blob instanceof Blob)) invalid('Expected a backup Blob or File.');
	checkArchiveBytes(blob.size, bounds);
	const reader = new ZipReader(new BlobReader(blob), { strictness: 'strict', useWebWorkers: false });
	try {
		const offset = await checkFooter(blob);
		signal?.throwIfAborted();
		const entries = await admit(reader, offset, bounds, signal);
		const members = new Map();
		let extractedBytes = 0;
		for (const [path, entry] of entries) {
			signal?.throwIfAborted();
			const bytes = new Uint8Array(entry.uncompressedSize);
			let written = 0;
			const sink = new WritableStream({
				write(chunk) {
					signal?.throwIfAborted();
					checkExtractedBytes(extractedBytes + chunk.byteLength, bounds, path);
					if (chunk.byteLength > bytes.length - written) invalid('Member exceeds declared length.', path);
					bytes.set(chunk, written);
					written += chunk.byteLength;
					extractedBytes += chunk.byteLength;
				},
			});
			await readEntry(entry, sink, { checkCrc32: true, signal });
			if (written !== bytes.length) invalid('Incomplete ZIP member.', path);
			members.set(path, bytes);
		}
		signal?.throwIfAborted();
		return { members, extractedBytes, archiveBytes: blob.size };
	} catch (cause) {
		signal?.throwIfAborted();
		if (cause instanceof BackupArchiveError) throw cause;
		throw new BackupArchiveError('INVALID_ARCHIVE', 'Cannot read ZIP directory.', { cause });
	} finally {
		await reader.close();
	}
}
