import { describe, expect, it } from 'vitest';
import { createViteConfig, pwaOptions } from './vite.config.js';
import { readApplicationVersion } from './build/buildMetadata.js';

describe('PWA build configuration', () => {
	it.each([
		['serve', 'development', 'dist', true],
		['build', undefined, 'dist', false],
		['build', 'production', 'dist', false],
		['build', 'diagnostic', 'dist-diagnostic', true],
	])('selects the tool boundary and output for %s mode %s', (command, mode, outDir, enabled) => {
		const config = createViteConfig({ command, mode, buildInfo: {} });
		expect(config.define.__DIAGNOSTICS__).toBe(enabled);
		expect(config.build.outDir).toBe(outDir);
	});

	it('uses consent-based service worker updates', () => {
		expect(pwaOptions.strategies).toBe('generateSW');
		expect(pwaOptions.registerType).toBe('prompt');
		expect(pwaOptions.injectRegister).toBe(false);
		expect(pwaOptions.workbox.skipWaiting).toBe(false);
		expect(pwaOptions.workbox.clientsClaim).toBe(false);
	});

	it('precaches the offline shell without runtime or PlantDB caching', () => {
		expect(pwaOptions.workbox.globPatterns).toEqual([
			'**/*.{js,css,html,gif,woff,woff2}',
			'assets/branding/solace-garden-green.svg',
			'assets/branding/solace-logo.svg',
			'assets/icons/android-chrome-192x192.png',
			'assets/icons/android-chrome-512x512.png',
			'assets/img/garden/placeholders/wheelbarrow.svg',
			'assets/img/garden/placeholders/flowers.svg',
			'assets/img/garden/placeholders/tools.svg',
			'assets/img/garden/placeholders/no-image.svg',
			'assets/img/garden/placeholders/veggies.svg',
			'assets/data/welcome-slides.json',
			'assets/temp/stock-images/placeholder-active.jpg',
			'assets/temp/stock-images/placeholder-planned.jpg',
			'assets/temp/stock-images/placeholder-archived.jpg',
			'assets/temp/stock-images/placeholder-draft.jpg',
		]);
		expect(pwaOptions.workbox.ignoreURLParametersMatching).toBeUndefined();
		expect(pwaOptions.workbox.globIgnores).toContain('assets/plantdb/**/*');
		expect(pwaOptions.workbox.globIgnores).toContain('build-info.json');
		expect(pwaOptions.workbox.runtimeCaching).toEqual([]);
		expect(pwaOptions.workbox.navigateFallback).toBe('index.html');
		expect(pwaOptions.workbox.navigateFallbackDenylist).toHaveLength(1);
		expect(pwaOptions.workbox.navigateFallbackDenylist.some((pattern) => pattern.test('/build-info.json'))).toBe(true);
		expect(pwaOptions.workbox.navigateFallbackDenylist.some((pattern) => pattern.test('/build-info.json?cache-bust=1'))).toBe(true);
	});

	it('exempts only content-hashed Vite outputs from Workbox revisioning', () => {
		const pattern = pwaOptions.workbox.dontCacheBustURLsMatching;
		for (const path of ['assets/index-MCbdW5pG.js', 'assets/workbox-window.prod.es5-Bd17z0YL.js',
			'assets/index-BZP0go5G.css', 'assets/bootstrap-icons-DJdhg9lH.woff2', 'assets/bootstrap-icons-BHUGvtHM.woff']) {
			expect(path).toMatch(pattern);
		}
		for (const path of [...pwaOptions.workbox.globPatterns.slice(1), 'index.html', 'manifest.webmanifest',
			'assets/index.js', 'assets/bootstrap-icons.woff2', 'assets/data/example-12345678.js']) {
			expect(path).not.toMatch(pattern);
		}
	});

	it('normalizes only Bootstrap Icons font queries before production asset hashing', () => {
		const plugin = createViteConfig({ command: 'build', buildInfo: {} }).plugins
			.find(plugin => plugin.name === 'solace-bootstrap-icon-fonts');
		const css = 'url("./fonts/bootstrap-icons.woff2?abc123"),url("./fonts/bootstrap-icons.woff?abc123"),url("other.svg?abc123")';
		expect(plugin.transform(css, '/node_modules/bootstrap-icons/font/bootstrap-icons.css'))
			.toBe('url("./fonts/bootstrap-icons.woff2"),url("./fonts/bootstrap-icons.woff"),url("other.svg?abc123")');
		expect(plugin.transform(css, '/other.css')).toBeUndefined();
	});

	it('uses one production metadata object for the embedded and emitted representations', () => {
		const buildInfo = {
			version: '0.0.3-alpha',
			configuration: 'production',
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
			configuration: 'development',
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
