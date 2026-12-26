import { readFileSync, mkdtempSync, writeFileSync, rmSync } from 'node:fs';
import { tmpdir } from 'node:os';
import { join } from 'node:path';
import { execFileSync } from 'node:child_process';
import { fileURLToPath } from 'node:url';
import { describe, expect, it, vi } from 'vitest';
import {
	BUILD_ID_PATTERN,
	UTC_TIMESTAMP_PATTERN,
	createBuildInfoAssetPlugin,
	createDevelopmentBuildMetadata,
	generateBuildMetadata,
	readApplicationVersion,
	inspectGitSource,
} from './buildMetadata.js';

describe('build metadata generation', () => {
	it('respects ignored files in a disposable real repository', () => {
		const cwd = mkdtempSync(join(tmpdir(), 'garden-git-'));
		const git = (...args) => execFileSync('git', args, { cwd, stdio: 'pipe' });
		try {
			git('init');
			writeFileSync(join(cwd, '.gitignore'), 'ignored\n');
			git('add', '.gitignore');
			git('-c', 'user.name=Test', '-c', 'user.email=test@example.test', '-c', 'commit.gpgsign=false', 'commit', '-m', 'fixture');
			writeFileSync(join(cwd, 'ignored'), 'generated');
			expect(inspectGitSource({ cwd })).toEqual({ gitCommit: git('rev-parse', 'HEAD').toString().trim(), gitDirty: false });
			writeFileSync(join(cwd, 'untracked'), 'source');
			expect(inspectGitSource({ cwd }).gitDirty).toBe(true);
		} finally {
			rmSync(cwd, { recursive: true, force: true });
		}
	});
	it.each(['', 'M  tracked.js\n', ' M tracked.js\n', '?? new.js\n'])('inspects full HEAD and porcelain status %j', (status) => {
		const execFile = vi.fn().mockReturnValueOnce('a'.repeat(40) + '\n').mockReturnValueOnce(status);
		expect(inspectGitSource({ execFile })).toEqual({ gitCommit: 'a'.repeat(40), gitDirty: status !== '' });
		expect(execFile.mock.calls[1][1]).toEqual(['status', '--porcelain', '--untracked-files=all']);
		expect(execFile.mock.calls[0][2].cwd).toBe(fileURLToPath(new URL('../', import.meta.url)));
	});
	it.each(['missing Git', 'outside repository', 'failed commands'])('reports unknown values for %s', () => {
		expect(inspectGitSource({ execFile: () => { throw new Error('unavailable'); } })).toEqual({ gitCommit: null, gitDirty: null });
	});
	it('rejects invalid revisions and preserves independently known status without commits', () => {
		const execFile = vi.fn().mockReturnValueOnce('HEAD\n').mockReturnValueOnce('');
		expect(inspectGitSource({ execFile })).toEqual({ gitCommit: null, gitDirty: false });
	});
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
			gitSource: { gitCommit: null, gitDirty: null },
		});

		expect(metadata).toEqual({
			version: '0.0.3-alpha',
			configuration: 'production',
			buildId: '20261130-191523-a8f32c91',
			builtAt: '2026-11-30T19:15:23.456Z',
			gitCommit: null,
			gitDirty: null,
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
			gitSource: { gitCommit: null, gitDirty: null },
		});
		const second = generateBuildMetadata({
			version: '1.0.0',
			now,
			randomBytesFn: () => Buffer.from('22222222', 'hex'),
			gitSource: { gitCommit: null, gitDirty: null },
		});

		expect(first.buildId).not.toBe(second.buildId);
	});

	it('represents development without a production identity', () => {
		expect(createDevelopmentBuildMetadata('0.0.3-alpha')).toEqual({
			version: '0.0.3-alpha',
			configuration: 'development',
			buildId: 'development',
			builtAt: null,
			gitCommit: null,
			gitDirty: null,
		});
	});

	it('emits the same object as build-info.json', () => {
		const metadata = generateBuildMetadata({
			version: '0.0.3-alpha',
			now: new Date('2026-11-30T19:15:23.000Z'),
			randomBytesFn: () => Buffer.from('a8f32c91', 'hex'),
			gitSource: { gitCommit: null, gitDirty: null },
		});
		const emitFile = vi.fn();

		createBuildInfoAssetPlugin(metadata).generateBundle.call({ emitFile });

		expect(emitFile).toHaveBeenCalledOnce();
		const emittedAsset = emitFile.mock.calls[0][0];
		expect(emittedAsset).toMatchObject({ type: 'asset', fileName: 'build-info.json' });
		expect(JSON.parse(emittedAsset.source)).toEqual(metadata);
	});
});
