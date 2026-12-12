export const BACKUP_LIMITS = Object.freeze({
	archiveBytes: 100 * 1024 * 1024,
	extractedBytes: 100 * 1024 * 1024,
});

export class BackupArchiveError extends Error {
	constructor(code, message, { path, cause } = {}) {
		super(message, { cause });
		this.name = 'BackupArchiveError';
		this.code = code;
		this.path = path;
	}
}

export function archiveLimits({ archiveBytes = BACKUP_LIMITS.archiveBytes, extractedBytes = BACKUP_LIMITS.extractedBytes } = {}) {
	if (![archiveBytes, extractedBytes].every(value => Number.isSafeInteger(value) && value >= 0)) {
		throw new RangeError('Backup limits must be nonnegative safe integers.');
	}
	return { archiveBytes, extractedBytes };
}

export function checkArchiveBytes(size, limits) {
	if (size > limits.archiveBytes) {
		throw new BackupArchiveError('ARCHIVE_TOO_LARGE', 'Backup exceeds the archive byte limit.');
	}
}

export function checkExtractedBytes(size, limits, path) {
	if (size > limits.extractedBytes) {
		throw new BackupArchiveError('EXTRACTED_TOO_LARGE', 'Backup exceeds the extracted byte limit.', { path });
	}
}
