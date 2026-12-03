export const ZIPTEST_PATH = '/dev/ziptest';

export function isZipTestPath(pathname, isDevelopment = import.meta.env.DEV) {
	return isDevelopment && pathname === ZIPTEST_PATH;
}
