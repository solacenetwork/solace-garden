import { randomBytes } from 'node:crypto';
import { readFileSync } from 'node:fs';

const PACKAGE_JSON_URL = new URL('../package.json', import.meta.url);

export const BUILD_ID_PATTERN = /^\d{8}-\d{6}-[0-9a-f]{8}$/;
export const UTC_TIMESTAMP_PATTERN = /^\d{4}-\d{2}-\d{2}T\d{2}:\d{2}:\d{2}\.\d{3}Z$/;

export function readApplicationVersion(packageJsonUrl = PACKAGE_JSON_URL) {
	const packageJson = JSON.parse(readFileSync(packageJsonUrl, 'utf8'));

	if (typeof packageJson.version !== 'string' || packageJson.version.length === 0) {
		throw new Error('package.json must define a non-empty version string.');
	}

	return packageJson.version;
}

export function generateBuildMetadata({
	version = readApplicationVersion(),
	now = new Date(),
	randomBytesFn = randomBytes,
} = {}) {
	const builtAt = now.toISOString();
	const timestamp = builtAt
		.slice(0, 19)
		.replaceAll('-', '')
		.replaceAll(':', '')
		.replace('T', '-');
	const suffix = randomBytesFn(4).toString('hex');

	return Object.freeze({
		version,
		buildId: `${timestamp}-${suffix}`,
		builtAt,
	});
}

export function createDevelopmentBuildMetadata(version = readApplicationVersion()) {
	return Object.freeze({
		version,
		buildId: 'development',
		builtAt: null,
	});
}

export function createBuildInfoAssetPlugin(buildInfo) {
	return {
		name: 'solace-build-info',
		apply: 'build',
		generateBundle() {
			this.emitFile({
				type: 'asset',
				fileName: 'build-info.json',
				source: `${JSON.stringify(buildInfo, null, 2)}\n`,
			});
		},
	};
}
