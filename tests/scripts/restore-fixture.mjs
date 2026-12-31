import { missingSimulation, readMediaFixture } from './media-fixture.mjs';
import { mediaStorage } from './media-storage.mjs';
import { chromium } from '@playwright/test';
import { lstat, realpath } from 'node:fs/promises';
import { dirname, join, resolve } from 'node:path';
import {
	APP_ORIGIN,
	displayPath,
	parseArguments,
	printSummary,
	readAndValidateFixture,
	validateStorageState,
	waitForEnter,
} from './fixture-state.mjs';

const { fixturePath, profilePath, profileName, force, withMedia, missing } = parseArguments(process.argv.slice(2), {
	allowProfile: true,
	allowForce: true,
	allowMedia: true,
});
const expected = await readAndValidateFixture(fixturePath);
console.log(`Validated fixture: ${displayPath(fixturePath)}`);
printSummary(expected.summary, expected.warnings);
const plan = withMedia ? await readMediaFixture(expected) : null;
const simulation = missing ? missingSimulation(plan, missing) : null;
if (plan) console.log(`Validated sample media files: ${plan.summary}.`);

async function statIfPresent(path) {
	try { return await lstat(path); }
	catch (error) { if (error.code === 'ENOENT') return null; throw error; }
}

async function inspectProfile(path) {
	// Do not follow symlinks or allow redirection outside the dedicated test directory.
	const root = resolve('tests/.chrome-fixture-profiles');
	if (dirname(path) !== root) throw new Error('Invalid named profile destination.');
	const tests = dirname(root);
	if (await realpath(tests) !== tests) throw new Error('Test directory must not be a symbolic link.');
	const rootStat = await statIfPresent(root);
	if (rootStat && (!rootStat.isDirectory() || rootStat.isSymbolicLink())) {
		throw new Error('Named profile directory must be a real directory.');
	}
	const target = await statIfPresent(path);
	if (target && (!target.isDirectory() || target.isSymbolicLink())) {
		throw new Error('Target profile must be a real directory.');
	}
	if (target) {
		for (const name of ['SingletonLock', 'SingletonSocket', 'SingletonCookie']) {
			if (await statIfPresent(join(path, name))) {
				throw new Error('Target profile has a Chromium lock marker. Close Chromium and inspect the profile before retrying. --force does not bypass locks.');
			}
		}
	}
	return Boolean(target);
}

async function waitForApplication(page) {
	if (new URL(page.url()).origin !== APP_ORIGIN) throw new Error('Unexpected application origin.');
	const readiness = await Promise.race([
		page.locator('.app-shell').waitFor({ state: 'visible' }).then(() => 'ready'),
		page.locator('.storage-recovery').waitFor({ state: 'visible' }).then(() => 'recovery'),
	]);
	if (readiness !== 'ready') throw new Error('Application storage initialization did not complete successfully after restoration.');
}

async function verify(context, { strict = false } = {}) {
	const page = context.pages()[0] ?? await context.newPage();
	await page.goto(APP_ORIGIN);
	await waitForApplication(page);
	const restored = validateStorageState(await context.storageState({ indexedDB: true }));
	if (restored.activeDatabaseName !== expected.activeDatabaseName) {
		throw new Error(`Restored active database is ${restored.activeDatabaseName}; expected ${expected.activeDatabaseName}.`);
	}
	if (restored.collectionId !== expected.collectionId ||
		restored.activeMediaDatabaseName !== expected.activeMediaDatabaseName) {
		throw new Error('Restored collection or active Media database differs from the fixture.');
	}
	const discrepancies = Object.entries(expected.summary.recordCounts).filter(
		([storeName, count]) => restored.summary.recordCounts[storeName] !== count,
	);
	if (discrepancies.length > 0) {
		const message = `Restored record counts differ after application startup: ${discrepancies.map(([name, count]) => `${name} expected ${count}, restored ${restored.summary.recordCounts[name]}`).join('; ')}.`;
		if (strict || plan) throw new Error(message);
		console.warn(`Warning: ${message}`);
	}
	printSummary(restored.summary, restored.warnings);
	if (discrepancies.length === 0) console.log('Restored record counts match the captured snapshot.');
	if (plan) {
		await page.evaluate(mediaStorage, { plan, apply: true });
		await page.reload();
		await waitForApplication(page);
		await page.evaluate(mediaStorage, { plan, apply: false });
		console.log(`Verified persisted media after reload: ${plan.summary}.`);
	}
	return page;
}

if (profileName === null) {
	// Existing isolated inspection mode; never writes to an authoring profile.
	const browser = await chromium.launch({ headless: false, timeout: 90_000 });
	try {
		const context = await browser.newContext({ storageState: expected.fixture, viewport: null });
		context.on('dialog', (dialog) => console.log(`Browser dialog (${dialog.type()}): ${dialog.message()}`));
		console.log('Fixture restored into an isolated Chromium context.');
		const page = await verify(context);
		if (simulation) {
			await page.evaluate(mediaStorage, { plan, simulation, apply: true });
			await page.reload();
			await waitForApplication(page);
			await page.evaluate(mediaStorage, { plan, simulation, apply: false });
			console.log(`Verified simulation after reload: ${simulation.summary}.`);
		}
		console.log('Inspect the Garden data in Chromium, then press Enter here to close.');
		await waitForEnter();
		await context.close();
	} finally {
		await browser.close();
	}
} else {
	const exists = await inspectProfile(profilePath);
	console.log(`Target profile: ${displayPath(profilePath)}`);
	console.log(`Profile exists: ${exists ? 'Yes' : 'No'}`);
	console.log(exists ? 'Operation: replace storage state in the dedicated test profile.' : 'Operation: create and populate a dedicated test profile.');
	console.log('Warning: Playwright storage-state replacement clears existing cookies, localStorage and IndexedDB in the context. Use only dedicated fixture profiles.');
	if (!force) {
		console.log('DRY RUN — No changes made. Use --force to perform restoration.');
	} else {
		// Check the dev server and fixture in a disposable context before writing.
		const trial = await chromium.launch({ headless: true, timeout: 90_000 });
		try {
			const context = await trial.newContext({ storageState: expected.fixture });
			await verify(context, { strict: true });
		} finally {
			await trial.close();
		}
		await inspectProfile(profilePath);
		const context = await chromium.launchPersistentContext(profilePath, {
			headless: true, timeout: 90_000, viewport: null,
		});
		try {
			if (typeof context.setStorageState !== 'function') throw new Error('Installed Playwright does not support setStorageState.');
			// Close any restored tabs before replacing storage.
			const blank = await context.newPage();
			for (const page of context.pages()) if (page !== blank) await page.close();
			const current = await context.storageState({ indexedDB: true });
			if (current.origins.some(({ origin }) => origin !== APP_ORIGIN)) {
				throw new Error('Target profile contains unrelated origin storage. Refusing replacement.');
			}
			await context.setStorageState(expected.fixture);
			await verify(context, { strict: true });
		} finally {
			await context.close();
		}
		console.log(`Fixture restored into persistent profile: ${displayPath(profilePath)}`);
		if (plan) console.log('Chromium closed. Profiles containing media cannot be captured as base fixtures.');
		else console.log('Chromium closed. Use capture-fixture.mjs with the same --profile to continue authoring.');
	}
}
