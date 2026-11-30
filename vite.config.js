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
  useCredentials: true,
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
    globPatterns: [
      '**/*.{js,css,html,woff,woff2}',
      'assets/branding/solace-garden-green.svg',
      'assets/branding/solace-logo.svg',
      'assets/icons/android-chrome-192x192.png',
      'assets/icons/android-chrome-512x512.png',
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
      /^\/sg(?:\/|$|\?)/,
      /^\/build-info\.json(?:\?.*)?$/,
    ],
    runtimeCaching: [],
    cleanupOutdatedCaches: true,
    skipWaiting: false,
    clientsClaim: false,
  },
};

export function createViteConfig({ command = 'serve', buildInfo } = {}) {
  const runningBuildInfo = buildInfo ?? (
    command === 'build'
      ? generateBuildMetadata()
      : createDevelopmentBuildMetadata()
  );
  const plugins = [preact(), VitePWA(pwaOptions)];

  if (command === 'build') {
    plugins.push(createBuildInfoAssetPlugin(runningBuildInfo));
  }

  return {
    define: {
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
