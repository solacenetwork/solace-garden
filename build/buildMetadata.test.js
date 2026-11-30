import { readFileSync } from 'node:fs';
import { describe, expect, it, vi } from 'vitest';
import {
	BUILD_ID_PATTERN,
	UTC_TIMESTAMP_PATTERN,
	createBuildInfoAssetPlugin,
	createDevelopmentBuildMetadata,
	generateBuildMetadata,
	readApplicationVersion,
} from './buildMetadata.js';

describe('build metadata generation', () => {
	it('reads the application version from package.json', () => {
		const packageJson = JSON.parse(readFileSync(new URL('../package.json', import.meta.url), 'utf8'));

		expect(readApplicationVersion()).toBe(packageJson.version);
	});

	it('uses one UTC timestamp for builtAt and the build ID', () => {
		const now = new Date('2026-11-30T19:15:23.456Z');
		const randomBytesFn = vi.fn(() => Buffer.from('a8f32c91', 'hex'));
		const metadata = generateBuildMetadata({
			version: '0.0.3-alpha',
			now,
			randomBytesFn,
		});

		expect(metadata).toEqual({
			version: '0.0.3-alpha',
			buildId: '20261130-191523-a8f32c91',
			builtAt: '2026-11-30T19:15:23.456Z',
		});
		expect(metadata.buildId).toMatch(BUILD_ID_PATTERN);
		expect(metadata.builtAt).toMatch(UTC_TIMESTAMP_PATTERN);
		expect(metadata.buildId.slice(0, 15)).toBe('20261130-191523');
		expect(randomBytesFn).toHaveBeenCalledOnce();
		expect(Object.isFrozen(metadata)).toBe(true);
	});

	it('generates a fresh random suffix for each metadata object', () => {
		const now = new Date('2026-11-30T19:15:23.000Z');
		const first = generateBuildMetadata({
			version: '1.0.0',
			now,
			randomBytesFn: () => Buffer.from('11111111', 'hex'),
		});
		const second = generateBuildMetadata({
			version: '1.0.0',
			now,
			randomBytesFn: () => Buffer.from('22222222', 'hex'),
		});

		expect(first.buildId).not.toBe(second.buildId);
	});

	it('represents development without a production identity', () => {
		expect(createDevelopmentBuildMetadata('0.0.3-alpha')).toEqual({
			version: '0.0.3-alpha',
			buildId: 'development',
			builtAt: null,
		});
	});

	it('emits the same object as build-info.json', () => {
		const metadata = generateBuildMetadata({
			version: '0.0.3-alpha',
			now: new Date('2026-11-30T19:15:23.000Z'),
			randomBytesFn: () => Buffer.from('a8f32c91', 'hex'),
		});
		const emitFile = vi.fn();

		createBuildInfoAssetPlugin(metadata).generateBundle.call({ emitFile });

		expect(emitFile).toHaveBeenCalledOnce();
		const emittedAsset = emitFile.mock.calls[0][0];
		expect(emittedAsset).toMatchObject({ type: 'asset', fileName: 'build-info.json' });
		expect(JSON.parse(emittedAsset.source)).toEqual(metadata);
	});
});
