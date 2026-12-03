import { describe, expect, it } from 'vitest';
import { applicationRoutes, routeCatalog } from '../../routes.js';
import {
	globalToolIds,
	moreDestinationIds,
	simpleCardIds,
	standardPrimaryIds,
} from '../../navigation.js';
import { ZIPTEST_PATH, isZipTestPath } from './route.js';

describe('ZIP Test Bench isolation', () => {
	it('recognizes its URL only in development', () => {
		expect(ZIPTEST_PATH).toBe('/dev/ziptest');
		expect(isZipTestPath(ZIPTEST_PATH, true)).toBe(true);
		expect(isZipTestPath(ZIPTEST_PATH, false)).toBe(false);
		expect(isZipTestPath('/dev/other', true)).toBe(false);
		expect(isZipTestPath('/dev/backup', true)).toBe(false);
	});

	it('does not register the prototype as a production route or navigation destination', () => {
		expect(applicationRoutes.some(({ path }) => path === ZIPTEST_PATH)).toBe(false);
		expect(routeCatalog.some(({ path }) => path === ZIPTEST_PATH)).toBe(false);
		for (const ids of [simpleCardIds, standardPrimaryIds, globalToolIds, moreDestinationIds]) {
			expect(ids).not.toContain('ziptest');
		}
	});
});
