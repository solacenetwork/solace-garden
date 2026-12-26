import { randomBytes } from 'node:crypto';
import { readFileSync } from 'node:fs';
import { execFileSync } from 'node:child_process';
import { fileURLToPath } from 'node:url';

const PACKAGE_JSON_URL = new URL('../package.json', import.meta.url);
const SOURCE_ROOT = fileURLToPath(new URL('../', import.meta.url));

export function inspectGitSource({ cwd = SOURCE_ROOT, execFile = execFileSync } = {}) {
	const options = { cwd, encoding: 'utf8', stdio: ['ignore', 'pipe', 'pipe'], timeout: 10000 };
	let gitCommit = null;
	let gitDirty = null;
	try {
		const commit = execFile('git', ['rev-parse', 'HEAD'], options).trim();
		if (/^[0-9a-f]{40}$/.test(commit)) gitCommit = commit;
	} catch { /* Unknown revision is allowed for disposable builds. */ }
	try {
		const status = execFile('git', ['status', '--porcelain', '--untracked-files=all'], options);
		if (typeof status === 'string') gitDirty = status.length > 0;
	} catch { /* Never infer clean status from a failed inspection. */ }
	return { gitCommit, gitDirty };
}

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
	configuration = 'production',
	version = readApplicationVersion(),
	now = new Date(),
	randomBytesFn = randomBytes,
	gitSource = inspectGitSource(),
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
		configuration,
		buildId: `${timestamp}-${suffix}`,
		builtAt,
		gitCommit: gitSource.gitCommit,
		gitDirty: gitSource.gitDirty,
	});
}

export function createDevelopmentBuildMetadata(version = readApplicationVersion()) {
	return Object.freeze({
		version,
		configuration: 'development',
		buildId: 'development',
		builtAt: null,
		gitCommit: null,
		gitDirty: null,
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
