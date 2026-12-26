import * as fs from 'node:fs';
import { execFileSync, spawnSync } from 'node:child_process';
import { tmpdir } from 'node:os';
import { dirname, join } from 'node:path';
import { fileURLToPath, pathToFileURL } from 'node:url';
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import { expectedOrigin, inventory, runDeploy } from './deploy.mjs';

let root, source, destination, dist, metadata, options;
const git = (cwd, ...args) => execFileSync('git', args, { cwd, encoding: 'utf8', stdio: 'pipe' });
const write = (rootPath, name, value) => {
	fs.mkdirSync(dirname(join(rootPath, name)), { recursive: true });
	fs.writeFileSync(join(rootPath, name), value);
};
const commit = (cwd) => {
	git(cwd, 'add', '.');
	git(cwd, '-c', 'user.name=Test', '-c', 'user.email=test@example.test', '-c', 'commit.gpgsign=false', 'commit', '-m', 'fixture');
};
const updateMetadata = (changes) => write(dist, 'build-info.json', JSON.stringify({ ...metadata, ...changes }));
const run = (extra = {}) => runDeploy({ ...options, ...extra });
const tree = () => inventory(destination, { destination: true });
const acceptDestination = () => commit(destination);

beforeEach(() => {
	root = fs.mkdtempSync(join(tmpdir(), 'garden-deploy-test-'));
	source = join(root, 'solace-garden');
	destination = join(root, 'solace-garden-www');
	dist = join(source, 'dist');
	fs.mkdirSync(source);
	fs.mkdirSync(destination);
	git(source, 'init');
	write(source, 'package.json', JSON.stringify({ name: 'solace-garden', version: '0.0.3-alpha' }));
	write(source, '.gitignore', 'dist/\ndist-diagnostic/\n');
	commit(source);
	git(destination, 'init');
	git(destination, 'remote', 'add', 'origin', 'git@github.com:solacenetwork/solace-garden-www.git');
	metadata = { version: '0.0.3-alpha', configuration: 'production', buildId: '20261130-215050-8fe3d468', builtAt: '2026-11-30T21:50:50.290Z', gitCommit: git(source, 'rev-parse', 'HEAD').trim(), gitDirty: false };
	updateMetadata({});
	write(dist, 'index.html', '<script type="module" src="/assets/index-abc.js"></script><link href="/assets/index-abc.css"><link href="/manifest.webmanifest">');
	write(dist, 'assets/index-abc.js', 'export const app = true;');
	write(dist, 'assets/index-abc.css', 'body {}');
	write(dist, 'manifest.webmanifest', JSON.stringify({ icons: [{ src: '/assets/icon.png' }] }));
	write(dist, 'assets/icon.png', 'icon');
	write(dist, 'sw.js', 'define(["./workbox-123"],()=>{precache([{url:"index.html"},{url:"assets/precache.js"}])});');
	write(dist, 'workbox-123.js', 'runtime');
	write(dist, 'assets/precache.js', 'precache asset');
	write(dist, '.htaccess', 'apache');
	options = { scriptUrl: pathToFileURL(join(source, 'scripts/deploy.mjs')).href, log: vi.fn() };
});
afterEach(() => fs.rmSync(root, { recursive: true, force: true }));

function rejectedUnchanged(pattern, extra) {
	const before = tree();
	options.log.mockClear();
	expect(() => run(extra)).toThrow(pattern);
	expect(tree()).toEqual(before);
	expect(options.log.mock.calls.flat().join('\n')).not.toContain('Deployment preparation successful.');
}

describe('source eligibility', () => {
	it('rejects mismatched configurations in either directory before synchronization', () => {
		const diagnostic = join(source, 'dist-diagnostic');
		fs.cpSync(dist, diagnostic, { recursive: true });
		updateMetadata({ configuration: 'diagnostic' });
		rejectedUnchanged(/Wrong build configuration/);
		rejectedUnchanged(/Wrong build configuration/, { argv: ['--diagnostic'] });
		write(diagnostic, 'build-info.json', JSON.stringify({ ...metadata, configuration: 'diagnostic' }));
		write(diagnostic, 'assets/diagnostic.js', 'diagnostic');
		run({ argv: ['--diagnostic'] });
		expect(tree()).toEqual(inventory(diagnostic));
	});

	it('accepts clean production metadata and an empty destination without HEAD', () => {
		expect(() => git(destination, 'rev-parse', 'HEAD')).toThrow();
		run();
		expect(tree()).toEqual(inventory(dist));
	});
	it('rejects missing dist', () => { fs.rmSync(dist, { recursive: true }); rejectedUnchanged(/ENOENT/); });
	it.each(['index.html', 'build-info.json', 'manifest.webmanifest', 'sw.js', '.htaccess', 'assets/index-abc.js', 'assets/index-abc.css', 'workbox-123.js', 'assets/icon.png', 'assets/precache.js'])('rejects missing entry %s', (name) => {
		fs.unlinkSync(join(dist, name)); rejectedUnchanged(/Missing/);
	});
	it('rejects malformed metadata JSON', () => { write(dist, 'build-info.json', '{'); rejectedUnchanged(/Invalid production/); });
	it.each([
		{ version: '' }, { version: 3 }, { buildId: 'development' }, { buildId: 'bad' },
		{ builtAt: '2026-02-30T21:50:50.290Z' }, { builtAt: '2026-11-30T21:50:51.290Z' },
		{ builtAt: '2026-11-30T21:50:50Z' }, { gitCommit: 'unknown' }, { gitCommit: null },
		{ gitDirty: true }, { gitDirty: null }, { gitDirty: 'false' }, { version: 'other' },
		{ gitCommit: 'a'.repeat(40) },
	])('rejects metadata %j', (changes) => { updateMetadata(changes); rejectedUnchanged(/Invalid|dirty|version|SHA/); });
	it('rejects missing properties', () => { delete metadata.gitDirty; updateMetadata({}); rejectedUnchanged(/Invalid production/); });
	it('rejects non-object metadata', () => { write(dist, 'build-info.json', '[]'); rejectedUnchanged(/Invalid production/); });
	it.each(['staged', 'unstaged', 'untracked'])('rejects %s source changes', (kind) => {
		write(source, kind === 'untracked' ? 'new.js' : 'package.json', '{}');
		if (kind === 'staged') git(source, 'add', '.');
		// Keep package valid so the Git status check is exercised.
		if (kind !== 'untracked') write(source, 'package.json', JSON.stringify({ name: 'solace-garden', version: '0.0.3-alpha', changed: true }));
		rejectedUnchanged(/Source working tree/);
	});
	it('rejects failed source inspection', () => rejectedUnchanged(/Git inspection failed/, { execFile: () => { throw new Error('secret'); } }));
	it('rejects unexpected application directory', () => {
		const other = join(root, 'other'); fs.renameSync(source, other);
		rejectedUnchanged(/Expected application/, { scriptUrl: pathToFileURL(join(other, 'scripts/deploy.mjs')).href });
	});
});

describe('destination protection', () => {
	it.each([
		'https://github.com/solacenetwork/solace-garden-www.git',
		'https://github.com/solacenetwork/solace-garden-www',
		'git@github.com:solacenetwork/solace-garden-www.git',
		'ssh://git@github.com/solacenetwork/solace-garden-www.git',
	])('accepts origin %s', (url) => { git(destination, 'remote', 'set-url', 'origin', url); run(); });
	it.each(['https://github.com/other/solace-garden-www.git', 'https://evil.test/solacenetwork/solace-garden-www.git', 'git@github.com:solacenetwork/solace-garden-www-extra.git', 'https://user:secret@github.com/solacenetwork/solace-garden-www.git'])('rejects wrong identity %s', (url) => {
		git(destination, 'remote', 'set-url', 'origin', url); rejectedUnchanged(/Destination origin/);
	});
	it('rejects missing destination', () => { fs.rmSync(destination, { recursive: true }); expect(() => run()).toThrow(/ENOENT/); });
	it('rejects absent Git metadata', () => { fs.rmSync(join(destination, '.git'), { recursive: true }); rejectedUnchanged(/ENOENT/); });
	it('rejects a destination symlink', () => {
		const other = join(root, 'elsewhere'); fs.renameSync(destination, other); fs.symlinkSync(other, destination);
		expect(() => run()).toThrow(/real directory/);
	});
	it.each(['staged', 'unstaged', 'untracked'])('rejects %s destination changes', (kind) => {
		write(destination, 'file', 'old'); acceptDestination(); write(destination, kind === 'untracked' ? 'new' : 'file', 'new');
		if (kind === 'staged') git(destination, 'add', '.');
		rejectedUnchanged(/Destination has/);
	});
	it('rejects ignored destination files', () => {
		fs.appendFileSync(join(destination, '.git/info/exclude'), '\nprivate\n');
		write(destination, 'private', 'valuable'); rejectedUnchanged(/ignored files/);
	});
	it('rejects wrong Git top-level', () => rejectedUnchanged(/top-level/, {
		execFile: (command, args, config) => config.cwd === destination && args.includes('--show-toplevel') ? root : execFileSync(command, args, config),
	}));
	it('rejects failed destination inspection without exposing Git stderr', () => rejectedUnchanged(/Git inspection failed/, {
		execFile: (command, args, config) => { if (config.cwd === destination) throw new Error('https://secret@github.com'); return execFileSync(command, args, config); },
	}));
});

describe('synchronization and integrity', () => {
	it('adds/replaces/removes, resolves both type conflicts, preserves unchanged files and Git metadata', () => {
		write(destination, 'obsolete/nested', 'old');
		write(destination, 'assets', 'old file');
		write(destination, 'index.html/old', 'old directory');
		write(destination, '.htaccess', 'apache');
		write(destination, 'sw.js', 'old worker');
		acceptDestination();
		const gitBefore = inventory(join(destination, '.git'));
		const unchanged = fs.statSync(join(destination, '.htaccess'));
		const original = inventory(dist);
		const { plan } = run();
		expect(plan.replaced).toContain('sw.js');
		expect(plan.removed).toContain('obsolete/nested');
		expect(tree()).toEqual(original);
		expect(inventory(dist)).toEqual(original);
		expect(inventory(join(destination, '.git'))).toEqual(gitBefore);
		expect(fs.statSync(join(destination, '.htaccess')).mtimeMs).toBe(unchanged.mtimeMs);
		expect(fs.statSync(join(destination, '.htaccess')).ino).toBe(unchanged.ino);
	});
	it('handles nested/empty directories and hidden files', () => {
		write(dist, 'nested/.hidden', 'hidden'); fs.mkdirSync(join(dist, 'empty'));
		run(); expect(tree()).toEqual(inventory(dist));
	});
	it('repeats an identical accepted artifact without rewriting files', () => {
		run(); acceptDestination();
		const before = fs.statSync(join(destination, 'index.html'));
		run();
		expect(fs.statSync(join(destination, 'index.html')).mtimeMs).toBe(before.mtimeMs);
		expect(options.log.mock.calls.flat().join('\n')).toContain('No synchronization changes');
	});
	it('does not stage or commit synchronized files', () => {
		run(); expect(git(destination, 'diff', '--cached', '--name-only')).toBe('');
		expect(() => git(destination, 'rev-parse', 'HEAD')).toThrow();
	});
	it('rejects subsequent deploy until destination changes are manually resolved', () => { run(); rejectedUnchanged(/Destination has/); });
});

describe('filesystem and recovery', () => {
	it.each(['source', 'destination'])('rejects %s contents symlinks', (kind) => {
		const path = kind === 'source' ? dist : destination;
		fs.symlinkSync(join(dist, 'index.html'), join(path, 'link'));
		if (kind === 'destination') acceptDestination();
		expect(() => run()).toThrow(/Symbolic link/);
	});
	it.each(['.git', 'nested/.git', '.GIT'])('rejects artifact Git metadata %s', (name) => { write(dist, name, 'metadata'); rejectedUnchanged(/\.git metadata/); });
	it('rejects a symlink dist root', () => { const other = join(source, 'output'); fs.renameSync(dist, other); fs.symlinkSync(other, dist); rejectedUnchanged(/real directory/); });
	it('rejects FIFOs without opening them', () => { execFileSync('mkfifo', [join(dist, 'pipe')]); rejectedUnchanged(/Unsupported filesystem/); });
	it('rejects escaping HTML references', () => { write(dist, 'index.html', '<script src="../outside.js"></script>'); rejectedUnchanged(/escapes/); });
	it('copy failure before mutation leaves previous deployment intact', () => {
		write(destination, 'old', 'original'); acceptDestination();
		rejectedUnchanged(/copy failure/, { io: { ...fs, copyFileSync: () => { throw new Error('copy failure'); } } });
	});
	it.each(['copy', 'integrity'])('restores original contents after %s failure during mutation', (kind) => {
		write(destination, 'index.html', 'original'); acceptDestination();
		let injected = false;
		const io = { ...fs, copyFileSync: (from, to, ...args) => {
			if (!injected && to.startsWith(destination + '/')) {
				injected = true;
				if (kind === 'copy') throw new Error('copy failure');
				fs.writeFileSync(to, 'truncated'); return;
			}
			return fs.copyFileSync(from, to, ...args);
		} };
		rejectedUnchanged(/original destination contents restored/, { io });
		expect(injected).toBe(true);
	});
	it('retains verified recovery files and gives instructions if recovery fails', () => {
		write(destination, 'old', 'original'); acceptDestination();
		let recoveryPath;
		const io = { ...fs,
			mkdtempSync: (...args) => { recoveryPath = fs.mkdtempSync(...args); return recoveryPath; },
			copyFileSync: (from, to, ...args) => { if (to.startsWith(destination + '/')) throw new Error('persistent failure'); return fs.copyFileSync(from, to, ...args); },
		};
		try {
			expect(() => run({ io })).toThrow(/recovery is incomplete.*Do NOT commit or push/);
			expect(fs.readFileSync(join(recoveryPath, 'original/old'), 'utf8')).toBe('original');
			expect(options.log.mock.calls.flat().join('\n')).not.toContain('Deployment preparation successful.');
		} finally { if (recoveryPath) fs.rmSync(recoveryPath, { recursive: true, force: true }); }
	});
	it('detects artifact changes during staging before mutation', () => {
		let changed = false;
		rejectedUnchanged(/verification failed|Files changed/, { io: { ...fs, copyFileSync: (from, to, ...args) => {
			fs.copyFileSync(from, to, ...args);
			if (!changed) { changed = true; write(dist, 'changed', 'new'); }
		} } });
	});
});

describe('command interface', () => {
	it('dry-run reports eligibility and plan without writes or temporary files', () => {
		const before = inventory(source, { destination: true });
		const gitBefore = inventory(join(destination, '.git'));
		const forbidden = () => { throw new Error('dry-run attempted mutation'); };
		run({ argv: ['--dry-run'], io: { ...fs, mkdtempSync: forbidden, copyFileSync: forbidden, mkdirSync: forbidden, rmSync: forbidden, unlinkSync: forbidden } });
		expect(inventory(source, { destination: true })).toEqual(before);
		expect(inventory(join(destination, '.git'))).toEqual(gitBefore);
		expect(tree().files).toEqual({});
		const output = options.log.mock.calls.flat().join('\n');
		for (const text of ['Source:', 'Destination:', metadata.version, metadata.buildId, metadata.gitCommit, 'Clean', 'added:', 'replaced:', 'removed:', 'unchanged:', 'Ready', 'final integrity verification has not occurred']) expect(output).toContain(text);
	});
	it('dry-run shares validation', () => { updateMetadata({ gitDirty: true }); rejectedUnchanged(/dirty/, { argv: ['--dry-run'] }); });
	it('help needs no repositories', () => { run({ argv: ['--help'], scriptUrl: 'file:///missing/scripts/deploy.mjs' }); expect(options.log).toHaveBeenCalledWith(expect.stringContaining('GitHub Desktop')); });
	it.each([['--bad'], ['elsewhere'], ['--dry-run', '--help'], ['--dry-run', '--dry-run']])('rejects arguments %j', (...argv) => { expect(() => run({ argv })).toThrow(/Unsupported/); });
	it('CLI normal and dry-run return zero with successful disposable artifacts', () => {
		for (const name of ['scripts/deploy.mjs', 'src/buildMetadataValidation.js']) {
			write(source, name, fs.readFileSync(new URL('../' + name, import.meta.url)));
		}
		commit(source);
		updateMetadata({ gitCommit: git(source, 'rev-parse', 'HEAD').trim() });
		const script = join(source, 'scripts/deploy.mjs');
		const dry = spawnSync(process.execPath, [script, '--dry-run'], { encoding: 'utf8', cwd: root });
		expect(dry.status, dry.stderr).toBe(0);
		expect(Object.keys(tree().files)).toHaveLength(0);
		const normal = spawnSync(process.execPath, [script], { encoding: 'utf8', cwd: root });
		expect(normal.status, normal.stderr).toBe(0);
		expect(tree()).toEqual(inventory(dist));
		const failed = spawnSync(process.execPath, [script], { encoding: 'utf8' });
		expect(failed.status).toBe(1);
		expect(failed.stdout).not.toContain('Deployment preparation successful.');
	});
	it('CLI uses correct help and failure exit codes', () => {
		const script = fileURLToPath(new URL('./deploy.mjs', import.meta.url));
		expect(spawnSync(process.execPath, [script, '--help']).status).toBe(0);
		expect(spawnSync(process.execPath, [script, '--bad']).status).toBe(1);
	});
	it('recognizes only exact GitHub repository identities', () => {
		expect(expectedOrigin('https://github.com/solacenetwork/solace-garden-www.git.evil')).toBe(false);
	});
});
