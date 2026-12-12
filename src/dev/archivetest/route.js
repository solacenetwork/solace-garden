export const ARCHIVE_TEST_PATH = '/dev/archivetest';

export function isArchiveTestPath(pathname, isDevelopment = import.meta.env.DEV) {
	return isDevelopment && pathname === ARCHIVE_TEST_PATH;
}
