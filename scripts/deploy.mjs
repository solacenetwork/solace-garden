import * as fs from 'node:fs';
import { execFileSync } from 'node:child_process';
import { createHash } from 'node:crypto';
import { tmpdir } from 'node:os';
import { basename, dirname, join, relative, resolve, sep } from 'node:path';
import { fileURLToPath } from 'node:url';
import { validateProductionBuildInfo } from '../src/buildMetadataValidation.js';

export const HELP = `SOLACE Garden — Deployment Preparation
Usage: npm run deploy or npm run deploy:diagnostic [-- --dry-run | --help]

Requires an accepted production dist/ (diagnostic uses dist-diagnostic/) built from the current clean source HEAD
and package version. Commit and push source before building; remote state is
not checked. Clone solacenetwork/solace-garden-www as a sibling of solace-garden.
The destination must be clean, with the expected origin (an empty clone is OK).

--dry-run  Validate and list changes without writing files or staging copies.
--help     Show this help.

Synchronizes the selected directory including hidden files, removes obsolete files,
preserves .git, and verifies SHA-256 inventories. Never builds or publishes.
Review destination changes in GitHub Desktop, then manually commit and push.
Hostinger auto-deployment requires separate configuration. Build once, test
that artifact, deploy that artifact. Do not edit either tree while this runs.`;

function requireCondition(condition, message) {
	if (!condition) throw new Error(message);
}

function inside(root, name) {
	const path = resolve(root, name);
	requireCondition(path.startsWith(root + sep), `Path escapes expected directory: ${name}`);
	return path;
}

function realDirectory(path, io) {
	const stat = io.lstatSync(path);
	requireCondition(stat.isDirectory() && !stat.isSymbolicLink(), `Expected a real directory: ${path}`);
	requireCondition(io.realpathSync(path) === path, `Directory must resolve to its exact expected path: ${path}`);
}

// lstat every entry; never follow links, including links to files within the tree.
export function inventory(root, { io = fs, destination = false } = {}) {
	const files = Object.create(null);
	const directories = [];
	function visit(directory, prefix = '') {
		for (const name of io.readdirSync(directory).sort()) {
			if (destination && !prefix && name === '.git') continue;
			requireCondition(name.toLowerCase() !== '.git', `Unexpected .git metadata in artifact contents: ${name}`);
			const key = prefix ? `${prefix}/${name}` : name;
			const path = inside(root, key);
			const stat = io.lstatSync(path);
			requireCondition(!stat.isSymbolicLink(), `Symbolic link rejected: ${path}`);
			if (stat.isDirectory()) {
				directories.push(key);
				visit(path, key);
			} else {
				requireCondition(stat.isFile(), `Unsupported filesystem entry: ${path}`);
				files[key] = createHash('sha256').update(io.readFileSync(path)).digest('hex');
			}
		}
	}
	visit(root);
	return { files, directories: directories.sort() };
}

function equalInventory(actual, expected) {
	return JSON.stringify(actual) === JSON.stringify(expected);
}

function verify(root, expected, io, destination = false) {
	requireCondition(equalInventory(inventory(root, { io, destination }), expected), `SHA-256 inventory verification failed: ${root}`);
}

export function expectedOrigin(value) {
	return /^(?:https:\/\/github\.com\/|git@github\.com:|ssh:\/\/git@github\.com\/)solacenetwork\/solace-garden-www(?:\.git)?\/?$/.test(value);
}

function git(cwd, args, execFile) {
	try {
		return execFile('git', ['--no-optional-locks', ...args], {
			cwd, encoding: 'utf8', stdio: ['ignore', 'pipe', 'pipe'], timeout: 10000,
		});
	} catch {
		// Git stderr can contain credential-bearing remote URLs. Do not print it.
		throw new Error(`Git inspection failed in ${cwd} (${args[0]}). Check Git and repository access.`);
	}
}

function validateGitRoot(root, execFile) {
	requireCondition(git(root, ['rev-parse', '--is-inside-work-tree'], execFile).trim() === 'true', `Not a Git working tree: ${root}`);
	requireCondition(git(root, ['rev-parse', '--show-toplevel'], execFile).trim() === root, `Git top-level does not match ${root}`);
}

function preflight(source, destination, io, execFile, diagnostic) {
	realDirectory(source, io);
	requireCondition(basename(source) === 'solace-garden', 'Expected application directory solace-garden.');
	const pkg = JSON.parse(io.readFileSync(join(source, 'package.json'), 'utf8'));
	requireCondition(pkg.name === 'solace-garden', 'Source package must identify solace-garden.');
	const dist = join(source, diagnostic ? 'dist-diagnostic' : 'dist');
	realDirectory(dist, io);
	const artifact = inventory(dist, { io });
	for (const name of ['index.html', 'build-info.json', 'manifest.webmanifest', 'sw.js', '.htaccess']) {
		requireCondition(Object.hasOwn(artifact.files, name), `Missing required production file: ${name}`);
	}
	let metadata;
	try {
		metadata = validateProductionBuildInfo(JSON.parse(io.readFileSync(join(dist, 'build-info.json'), 'utf8')));
	} catch (error) {
		throw new Error(`Invalid production build-info.json (${error.code ?? 'malformed JSON'}). Explicitly build and accept a replacement artifact.`);
	}
	requireCondition(metadata.configuration === (diagnostic ? 'diagnostic' : 'production'), 'Wrong build configuration for this deployment command.');
	requireCondition(metadata.gitCommit !== null && metadata.gitDirty === false, 'Build is dirty or has unknown Git provenance. Commit source, then explicitly build and accept a clean artifact.');
	requireCondition(metadata.version === pkg.version, 'Build version differs from package.json. Explicitly build and accept a replacement artifact.');
	validateGitRoot(source, execFile);
	const head = git(source, ['rev-parse', 'HEAD'], execFile).trim();
	requireCondition(/^[0-9a-f]{40}$/.test(head) && head === metadata.gitCommit, 'Build Git SHA differs from current source HEAD. Explicitly build and accept a replacement artifact.');
	requireCondition(git(source, ['status', '--porcelain', '--untracked-files=all'], execFile) === '', 'Source working tree is not clean. Review, commit and push source, then build and accept an artifact.');

	// Verify the installed Vite/PWA output's entry references, without fixed hashes.
	const html = io.readFileSync(join(dist, 'index.html'), 'utf8');
	const refs = [...html.matchAll(/(?:src|href)=["']([^"']+)["']/g)].map((match) => match[1]);
	for (const ref of refs) {
		requireCondition(!/^(?:[a-z]+:|\/\/)/i.test(ref), `Unexpected external entry reference: ${ref}`);
		const key = decodeURIComponent(ref.split(/[?#]/)[0]).replace(/^\//, '').replace(/^\.\//, '');
		inside(dist, key);
		requireCondition(Object.hasOwn(artifact.files, key), `Missing HTML entry reference: ${key}`);
	}
	requireCondition(refs.some((ref) => /\.js(?:[?#]|$)/.test(ref)) && refs.some((ref) => /\.css(?:[?#]|$)/.test(ref)), 'Missing generated JavaScript/CSS entry references.');
	const worker = io.readFileSync(join(dist, 'sw.js'), 'utf8');
	const workbox = [...worker.matchAll(/["'](?:\.\/)?(workbox-[\w-]+)(?:\.js)?["']/g)];
	requireCondition(workbox.length > 0, 'Missing generated Workbox runtime reference.');
	for (const [, name] of workbox) requireCondition(Object.hasOwn(artifact.files, `${name}.js`), `Missing Workbox runtime: ${name}.js`);
	const precache = [...worker.matchAll(/\burl:["']([^"']+)["']/g)];
	requireCondition(precache.length > 0, 'Missing generated service-worker precache entries.');
	for (const [, name] of precache) {
		inside(dist, name);
		requireCondition(Object.hasOwn(artifact.files, name), `Missing service-worker precache file: ${name}`);
	}
	const manifest = JSON.parse(io.readFileSync(join(dist, 'manifest.webmanifest'), 'utf8'));
	requireCondition(Array.isArray(manifest.icons) && manifest.icons.length > 0, 'Missing manifest icons.');
	for (const icon of manifest.icons) {
		requireCondition(typeof icon.src === 'string', 'Invalid manifest icon reference.');
		const name = icon.src.replace(/^\//, '');
		inside(dist, name);
		requireCondition(Object.hasOwn(artifact.files, name), `Missing manifest icon: ${name}`);
	}

	requireCondition(destination === join(dirname(source), 'solace-garden-www'), 'Unexpected destination path.');
	realDirectory(destination, io);
	const gitStat = io.lstatSync(join(destination, '.git'));
	requireCondition(gitStat.isDirectory() && !gitStat.isSymbolicLink(), 'Destination must have its own real .git directory.');
	validateGitRoot(destination, execFile);
	const origins = git(destination, ['remote', 'get-url', '--all', 'origin'], execFile).trim().split(/\r?\n/);
	requireCondition(origins.length === 1 && expectedOrigin(origins[0]), 'Destination origin must identify solacenetwork/solace-garden-www on GitHub.');
	requireCondition(git(destination, ['status', '--porcelain', '--untracked-files=all'], execFile) === '', 'Destination has staged, unstaged or untracked changes. Review and commit or resolve them manually first.');
	const previous = inventory(destination, { io, destination: true });
	// Include ignored files even when an ignore rule comes from global Git config.
	requireCondition(git(destination, ['ls-files', '--others', '--ignored', '--exclude-standard', '-z'], execFile) === '', 'Destination contains unexpected ignored files. Move or resolve them manually first.');
	return { dist, metadata, artifact, previous };
}

export function planChanges(artifact, previous) {
	const added = [], replaced = [], removed = [], unchanged = [];
	for (const [name, hash] of Object.entries(artifact.files)) {
		if (!Object.hasOwn(previous.files, name)) added.push(name);
		else if (previous.files[name] !== hash) replaced.push(name);
		else unchanged.push(name);
	}
	for (const name of Object.keys(previous.files)) if (!Object.hasOwn(artifact.files, name)) removed.push(name);
	return { added, replaced, removed, unchanged };
}

function copyTree(from, to, tree, io) {
	for (const name of tree.directories) io.mkdirSync(inside(to, name), { recursive: true });
	for (const name of Object.keys(tree.files)) io.copyFileSync(inside(from, name), inside(to, name), fs.constants.COPYFILE_EXCL);
}

function clearContents(root, io) {
	// Always traverse before deleting; .git is excluded only at destination root.
	inventory(root, { io, destination: true });
	for (const name of io.readdirSync(root)) if (name !== '.git') io.rmSync(inside(root, name), { recursive: true, force: true });
}

export function runDeploy({ argv = [], scriptUrl = import.meta.url, io = fs, execFile = execFileSync, log = console.log } = {}) {
	const diagnostic = argv[0] === '--diagnostic';
	if (diagnostic) argv = argv.slice(1);
	requireCondition(argv.length === 0 || (argv.length === 1 && ['--dry-run', '--help'].includes(argv[0])), 'Unsupported arguments. Use --dry-run or --help.');
	if (argv[0] === '--help') { log(HELP); return; }
	const source = resolve(dirname(fileURLToPath(scriptUrl)), '..');
	const destination = join(dirname(source), 'solace-garden-www');
	const validated = preflight(source, destination, io, execFile, diagnostic);
	const { dist, metadata, artifact, previous } = validated;
	const plan = planChanges(artifact, previous);
	log(`SOLACE Garden — Deployment Preparation\n\nSource:      ${dist}\nDestination: ${destination}\n\nConfiguration: ${metadata.configuration}\nVersion:     ${metadata.version}\nBuild ID:    ${metadata.buildId}\nGit commit:  ${metadata.gitCommit}\nGit status:  Clean\n\n[PASS] Production artifact validated\n[PASS] Source revision verified\n[PASS] Destination repository verified\n[PASS] Destination working tree clean`);
	log('\nSynchronization:');
	for (const [label, names] of Object.entries(plan)) {
		log(`  ${label}: ${names.length}`);
		if (label !== 'unchanged') for (const name of names) log(`    ${name}`);
	}
	const changed = plan.added.length + plan.replaced.length + plan.removed.length > 0
		|| JSON.stringify(artifact.directories) !== JSON.stringify(previous.directories);
	if (argv[0] === '--dry-run') {
		log('\n[PASS] Ready for synchronization (dry-run). No files changed; final integrity verification has not occurred.');
		return { plan, metadata };
	}
	if (!changed) {
		verify(destination, artifact, io, true);
		log('\nNo synchronization changes were necessary.');
	} else {
		let temporary;
		let mutated = false;
		let preserveRecovery = false;
		try {
			temporary = io.mkdtempSync(join(tmpdir(), 'solace-deploy-'));
			const stage = join(temporary, 'artifact');
			const backup = join(temporary, 'original');
			io.mkdirSync(stage);
			io.mkdirSync(backup);
			copyTree(dist, stage, artifact, io);
			verify(stage, artifact, io);
			copyTree(destination, backup, previous, io);
			verify(backup, previous, io);
			const current = preflight(source, destination, io, execFile, diagnostic);
			requireCondition(equalInventory(current.artifact, artifact) && equalInventory(current.previous, previous), 'Files changed during preparation. Retry after closing editors/build tools.');
			mutated = true;
			for (const name of plan.removed) io.unlinkSync(inside(destination, name));
			for (const name of [...previous.directories].sort((a, b) => b.length - a.length)) {
				if (!artifact.directories.includes(name)) io.rmdirSync(inside(destination, name));
			}
			for (const name of artifact.directories) io.mkdirSync(inside(destination, name), { recursive: true });
			for (const name of [...plan.added, ...plan.replaced]) io.copyFileSync(inside(stage, name), inside(destination, name));
			verify(destination, artifact, io, true);
			verify(dist, artifact, io);
		} catch (error) {
			if (mutated) {
				try {
					clearContents(destination, io);
					copyTree(join(temporary, 'original'), destination, previous, io);
					verify(destination, previous, io, true);
				} catch {
					preserveRecovery = true;
					throw new Error(`Synchronization failed; automatic recovery is incomplete. Recovery files: ${temporary}/original. Do NOT commit or push. Close other tools, preserve .git, and restore deployment contents from this verified backup before retrying.`, { cause: error });
				}
				throw new Error(`Synchronization failed; original destination contents restored. Do not commit or push this failed preparation. ${error.message}`, { cause: error });
			}
			throw error;
		} finally {
			if (temporary && !preserveRecovery) io.rmSync(temporary, { recursive: true, force: true });
		}
	}
	log('\n[PASS] Deployment files synchronized\n[PASS] SHA-256 integrity verification\n\nDeployment preparation successful.\nReview changes in GitHub Desktop, then commit and push solace-garden-www.\nNo build, Git commit or push was performed.');
	return { plan, metadata };
}

if (process.argv[1] && resolve(process.argv[1]) === fileURLToPath(import.meta.url)) {
	try { runDeploy({ argv: process.argv.slice(2) }); }
	catch (error) { console.error(`[FAIL] ${error.message}`); process.exitCode = 1; }
}
