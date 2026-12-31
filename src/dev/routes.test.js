import { describe, expect, it } from 'vitest';
import { applicationRoutes, routeCatalog } from '../routes.js';
import { globalToolIds, moreDestinationIds, simpleCardIds, standardPrimaryIds } from '../navigation.js';
import { ARCHIVE_TEST_PATH, isArchiveTestPath } from './archivetest/route.js';
import { CAROUSEL_POC_PATH, isCarouselPocPath } from './carousel/route.js';
import { HUBTEST_PATH, isHubtestPath } from './hubtest/route.js';
import { WIZARD_PREVIEW_PATH, isWizardPreviewPath } from './wizard/route.js';
import { toolGroups } from './DeveloperTools.jsx';

describe('developer tool isolation', () => {
	it('lists each development facility once, including the standalone preview', () => {
		const paths = toolGroups.flatMap(([, tools]) => tools.map(([path]) => path));
		expect(paths.sort()).toEqual([
			'/dev/archivetest', '/dev/camera', '/dev/capture', '/dev/carousel', '/dev/hubtest',
			'/dev/mediafixture', '/dev/octet', '/dev/webptest', '/dev/wizard', '/src/dev/garden-types-preview.html',
		]);
		expect(routeCatalog.some(({ path }) => path?.startsWith('/dev/'))).toBe(false);
	});

	it.each([
		[ARCHIVE_TEST_PATH, isArchiveTestPath, 'archivetest'],
		[CAROUSEL_POC_PATH, isCarouselPocPath, 'carousel-poc'],
		[HUBTEST_PATH, isHubtestPath, 'hubtest'],
		[WIZARD_PREVIEW_PATH, isWizardPreviewPath, 'wizard-preview'],
	])('keeps %s development-only and outside Garden navigation', (path, matches, id) => {
		expect(matches(path, true)).toBe(true);
		expect(matches(path, false)).toBe(false);
		expect(matches('/dev/other', true)).toBe(false);
		expect(applicationRoutes.some(route => route.path === path)).toBe(false);
		for (const ids of [simpleCardIds, standardPrimaryIds, globalToolIds, moreDestinationIds]) {
			expect(ids).not.toContain(id);
		}
	});
});
