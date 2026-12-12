import { describe, expect, it } from 'vitest';
import { applicationRoutes, routeCatalog } from '../../routes.js';
import {
	globalToolIds,
	moreDestinationIds,
	simpleCardIds,
	standardPrimaryIds,
} from '../../navigation.js';
import { ARCHIVE_TEST_PATH, isArchiveTestPath } from './route.js';

describe('SGA Test Bench isolation', () => {
	it('recognizes its URL only in development', () => {
		expect(ARCHIVE_TEST_PATH).toBe('/dev/archivetest');
		expect(isArchiveTestPath(ARCHIVE_TEST_PATH, true)).toBe(true);
		expect(isArchiveTestPath(ARCHIVE_TEST_PATH, false)).toBe(false);
		expect(isArchiveTestPath('/dev/other', true)).toBe(false);
		expect(isArchiveTestPath('/dev/ziptest', true)).toBe(false);
		expect(isArchiveTestPath('/dev/backup', true)).toBe(false);
	});

	it('does not register the prototype as a production route or navigation destination', () => {
		expect(applicationRoutes.some(({ path }) => path === ARCHIVE_TEST_PATH)).toBe(false);
		expect(routeCatalog.some(({ path }) => path === ARCHIVE_TEST_PATH)).toBe(false);
		for (const ids of [simpleCardIds, standardPrimaryIds, globalToolIds, moreDestinationIds]) {
			expect(ids).not.toContain('archivetest');
		}
	});
});
