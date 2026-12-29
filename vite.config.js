import { hashedAsset } from './build/precacheRevisions.js';
import { defineConfig } from 'vite';
import preact from '@preact/preset-vite';
import { VitePWA } from 'vite-plugin-pwa';
import { configDefaults } from 'vitest/config';
import {
  createBuildInfoAssetPlugin,
  createDevelopmentBuildMetadata,
  generateBuildMetadata,
} from './build/buildMetadata.js';

export const pwaOptions = {
  strategies: 'generateSW',
  registerType: 'prompt',
  injectRegister: false,
  includeManifestIcons: false,
  manifest: {
    name: 'SOLACE Garden',
    short_name: 'SOLACE Garden',
    description: 'Plan, track, and remember your growing seasons.',
    start_url: '/',
    scope: '/',
    display: 'standalone',
    theme_color: '#486747',
    background_color: '#F7F5EE',
    icons: [
      {
        src: '/assets/icons/android-chrome-192x192.png',
        sizes: '192x192',
        type: 'image/png',
        purpose: 'any',
      },
      {
        src: '/assets/icons/android-chrome-512x512.png',
        sizes: '512x512',
        type: 'image/png',
        purpose: 'any',
      },
    ],
  },
  workbox: {
    dontCacheBustURLsMatching: hashedAsset,
    globPatterns: [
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
    ],
    globIgnores: [
      'assets/plantdb/**/*',
      'build-info.json',
    ],
    navigateFallback: 'index.html',
    navigateFallbackDenylist: [
      /^\/build-info\.json(?:\?.*)?$/,
    ],
    runtimeCaching: [],
    cleanupOutdatedCaches: true,
    skipWaiting: false,
    clientsClaim: false,
  },
};

export function createViteConfig({ command = 'serve', mode, buildInfo } = {}) {
  const diagnostic = command === 'build' && mode === 'diagnostic';
  const outDir = diagnostic ? 'dist-diagnostic' : 'dist';
  const runningBuildInfo = buildInfo ?? (
    command === 'build'
      ? generateBuildMetadata({ configuration: diagnostic ? 'diagnostic' : 'production' })
      : createDevelopmentBuildMetadata()
  );
  const plugins = [preact(), VitePWA({ ...pwaOptions, outDir })];

  if (command === 'build') {
    // Vite hashes these files. The upstream query would miss Workbox's exact URL.
    plugins.push({
      name: 'solace-bootstrap-icon-fonts',
      enforce: 'pre',
      transform(css, id) {
        if (!id.endsWith('/bootstrap-icons/font/bootstrap-icons.css')) return;
        return css.replace(/(\.\/fonts\/bootstrap-icons\.woff2?)\?[a-f\d]+(?=["'])/gi, '$1');
      },
    }, createBuildInfoAssetPlugin(runningBuildInfo));
  }

  return {
    build: { outDir },
    define: {
      __DIAGNOSTICS__: command === 'serve' || diagnostic,
      __SOLACE_BUILD_INFO__: JSON.stringify(runningBuildInfo),
    },
    plugins,
    server: {
      host: '0.0.0.0',
      port: 5173,
    },
    test: {
      exclude: [
        ...configDefaults.exclude,
        'tests/e2e/**',
      ],
    },
  };
}

export default defineConfig((configEnv) => createViteConfig(configEnv));
