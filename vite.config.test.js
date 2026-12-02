import { describe, expect, it } from 'vitest';
import { createViteConfig, pwaOptions } from './vite.config.js';
import { readApplicationVersion } from './build/buildMetadata.js';

describe('PWA build configuration', () => {
	it('uses consent-based service worker updates', () => {
		expect(pwaOptions.strategies).toBe('generateSW');
		expect(pwaOptions.registerType).toBe('prompt');
		expect(pwaOptions.injectRegister).toBe(false);
		expect(pwaOptions.workbox.skipWaiting).toBe(false);
		expect(pwaOptions.workbox.clientsClaim).toBe(false);
	});

	it('precaches the offline shell without runtime or PlantDB caching', () => {
		expect(pwaOptions.workbox.globPatterns).toContain('**/*.{js,css,html,woff,woff2}');
		expect(pwaOptions.workbox.globPatterns).toEqual(expect.arrayContaining([
			'assets/data/welcome-slides.json',
			'assets/temp/stock-images/placeholder-active.jpg',
			'assets/temp/stock-images/placeholder-planned.jpg',
			'assets/temp/stock-images/placeholder-archived.jpg',
			'assets/temp/stock-images/placeholder-draft.jpg',
		]));
		expect(pwaOptions.workbox.globIgnores).toContain('assets/plantdb/**/*');
		expect(pwaOptions.workbox.globIgnores).toContain('build-info.json');
		expect(pwaOptions.workbox.runtimeCaching).toEqual([]);
		expect(pwaOptions.workbox.navigateFallback).toBe('index.html');
		expect(pwaOptions.workbox.navigateFallbackDenylist).toHaveLength(1);
		expect(pwaOptions.workbox.navigateFallbackDenylist.some((pattern) => pattern.test('/build-info.json'))).toBe(true);
		expect(pwaOptions.workbox.navigateFallbackDenylist.some((pattern) => pattern.test('/build-info.json?cache-bust=1'))).toBe(true);
	});

	it('uses one production metadata object for the embedded and emitted representations', () => {
		const buildInfo = {
			version: '0.0.3-alpha',
			buildId: '20261130-191523-a8f32c91',
			builtAt: '2026-11-30T19:15:23.000Z',
			gitCommit: 'a'.repeat(40),
			gitDirty: false,
		};
		const config = createViteConfig({ command: 'build', buildInfo });
		const buildInfoPlugin = config.plugins.find((plugin) => plugin.name === 'solace-build-info');
		let emittedAsset;

		buildInfoPlugin.generateBundle.call({
			emitFile(asset) {
				emittedAsset = asset;
			},
		});

		expect(JSON.parse(config.define.__SOLACE_BUILD_INFO__)).toEqual(buildInfo);
		expect(JSON.parse(emittedAsset.source)).toEqual(buildInfo);
	});

	it('uses explicit development metadata and does not emit a deployed artifact while serving', () => {
		const config = createViteConfig({ command: 'serve' });

		expect(JSON.parse(config.define.__SOLACE_BUILD_INFO__)).toEqual({
			version: readApplicationVersion(),
			buildId: 'development',
			builtAt: null,
			gitCommit: null,
			gitDirty: null,
		});
		expect(config.plugins.some((plugin) => plugin.name === 'solace-build-info')).toBe(false);
	});

	it('defines the root-scoped standalone manifest and required icons', () => {
		expect(pwaOptions.useCredentials).toBeUndefined();
		expect(pwaOptions.manifest).toMatchObject({
			name: 'SOLACE Garden',
			short_name: 'SOLACE Garden',
			start_url: '/',
			scope: '/',
			display: 'standalone',
			theme_color: '#486747',
			background_color: '#F7F5EE',
		});
		expect(pwaOptions.manifest.icons.map(({ sizes }) => sizes)).toEqual(['192x192', '512x512']);
	});
});
