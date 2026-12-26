import { describe, expect, it } from 'vitest';
import { getBuildInfo, isProductionBuild } from './buildInfo.js';
import { readApplicationVersion } from '../build/buildMetadata.js';

describe('running build information', () => {
	it('provides immutable development metadata during Vitest development mode', () => {
		const buildInfo = getBuildInfo();

		expect(buildInfo).toEqual({
			version: readApplicationVersion(),
			configuration: 'development',
			buildId: 'development',
			builtAt: null,
			gitCommit: null,
			gitDirty: null,
		});
		expect(Object.isFrozen(buildInfo)).toBe(true);
		expect(isProductionBuild()).toBe(false);
	});
});
