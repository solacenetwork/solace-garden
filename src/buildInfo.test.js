import { describe, expect, it } from 'vitest';
import { getBuildInfo, isProductionBuild } from './buildInfo.js';

describe('running build information', () => {
	it('provides immutable development metadata during Vitest development mode', () => {
		const buildInfo = getBuildInfo();

		expect(buildInfo).toEqual({
			version: '0.0.3-alpha',
			buildId: 'development',
			builtAt: null,
		});
		expect(Object.isFrozen(buildInfo)).toBe(true);
		expect(isProductionBuild()).toBe(false);
	});
});
