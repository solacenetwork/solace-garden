import assert from 'node:assert/strict';
import { readFileSync, readdirSync, statSync } from 'node:fs';
import { join } from 'node:path';
import { verifyPrecacheRevisions } from './precacheRevisions.js';

// Check the actual generateSW output independently of the source glob patterns.
const configuration = process.argv[2] ?? 'production';
assert.ok(['production', 'diagnostic'].includes(configuration));
const diagnostic = configuration === 'diagnostic';
const dist = diagnostic ? 'dist-diagnostic' : 'dist';
const read = path => readFileSync(join(dist, path), 'utf8');
const manifest = read('sw.js').match(/\.precacheAndRoute\(\[([\s\S]*?)\]/)?.[1];
assert.ok(manifest, 'Missing generated Workbox precache');
const origin = 'https://garden.invalid';
const revisions = verifyPrecacheRevisions(manifest, path => readFileSync(join(dist, path)));
const precache = new Set(Array.from(revisions.keys(), path => new URL(path, origin).href));
const versioned = [...revisions.values()].filter(Boolean).length;
console.log(`Verified ${versioned} content revisions and ${precache.size - versioned} hashed filenames.`);
const requests = new Set();
function verify(path, base = '/') {
	const url = new URL(path, origin + base);
	assert.ok(precache.has(url.href), `Missing exact precache entry for ${url.href}`);
	assert.ok(statSync(join(dist, url.pathname)).isFile(), `Missing file for ${url.href}`);
	requests.add(url.pathname);
}

const assets = readdirSync(join(dist, 'assets'));
for (const file of assets.filter(name => name.endsWith('.css'))) {
	const path = '/assets/' + file;
	for (const [, src] of read(path).matchAll(/url\(["']?([^"')]+)["']?\)/g)) {
		if (!src.startsWith('data:') && !src.startsWith('#')) verify(src, path);
	}
}
for (const extension of ['woff', 'woff2']) {
	assert.ok([...requests].some(path => path.startsWith('/assets/bootstrap-icons-') && path.endsWith('.' + extension)),
		`Missing Bootstrap Icons ${extension} request`);
}

const scripts = assets.filter(name => name.endsWith('.js')).map(name => read('assets/' + name)).join('\n');
assert.doesNotMatch(scripts, /Development performance|data-dev-photo-pending|DevPerformanceFooter|VITE_DEV_PERFORMANCE|Thumbnail requests|Average retrieval|trackRetrieval|startRetrievals/);
assert.doesNotMatch(scripts, /mediafixture|Sample media fixture|sample-media\.json|pexels-romakaiuk-4912037/i);
for (const [, src] of scripts.matchAll(/["'`](\/assets\/(?:branding|img\/garden\/placeholders)\/[^"'`]+)["'`]/g)) {
	verify(src);
}
for (const name of ['wheelbarrow', 'flowers', 'tools', 'veggies', 'no-image']) {
	assert.ok(requests.has(`/assets/img/garden/placeholders/${name}.svg`), `Missing Garden graphic: ${name}`);
}
assert.ok(requests.has('/assets/branding/solace-garden-green.svg'));
const favicon = read('index.html').match(/rel="icon" href="([^"]+)"/)?.[1];
assert.ok(favicon, 'Missing favicon');
verify(favicon);
verify('/manifest.webmanifest');
for (const icon of JSON.parse(read('manifest.webmanifest')).icons) verify(icon.src);
verify('/assets/data/welcome-slides.json');
for (const slide of JSON.parse(read('assets/data/welcome-slides.json'))) verify(slide.image);
console.log(`Verified ${requests.size} offline UI requests against ${precache.size} Workbox entries.`);

const metadata = JSON.parse(read('build-info.json'));
assert.equal(metadata.configuration, configuration);
assert.ok(scripts.includes(metadata.buildId), 'Embedded build ID mismatch');
assert.ok(!precache.has(origin + '/build-info.json'));
verify('/index.html');
for (const file of assets.filter(name => /\.(js|css)$/.test(name))) verify('/assets/' + file);
const styles = assets.filter(name => name.endsWith('.css')).map(name => read('assets/' + name)).join('\n');
const output = [scripts, styles, manifest, ...readdirSync(dist, { recursive: true })].join('\n');
for (const marker of ['getUserMedia', 'Take Photo', 'Use Photo', 'garden-camera', 'visibilitychange']) {
	assert.ok(scripts.includes(marker), `Missing production behavior: ${marker}`);
}
const pickerChunks = assets.filter(name => /^MediaPickerPreview-.*\.js$/.test(name));
assert.equal(pickerChunks.length, diagnostic ? 1 : 0, `Unexpected ${configuration} picker preview chunk count`);
for (const marker of ['Media picker preview', 'Pick multiple', '/dev/camera', '/dev/capture', '/dev/webptest', 'Developer Tools', 'Diagnostic Build',
	'solace-garden.camera-log', 'editor-mount', 'capture-request', 'draft-checkpoint', 'preview-loaded',
	'camera-indicator', 'capture-prototype', 'WebP benchmark', 'solace-media-benchmark']) {
	assert.equal(output.includes(marker), diagnostic, `Unexpected ${configuration} inclusion state: ${marker}`);
}
for (const selector of ['.camera-indicator', '.capture-prototype', '.webptest']) {
	assert.equal(styles.includes(selector), diagnostic, `Unexpected ${configuration} CSS: ${selector}`);
}
assert.doesNotMatch(output, /\/dev\/(?:archivetest|carousel|hubtest|wizard|octet|garden-types-preview)|ArchiveTest|CarouselPoc|HubTest|WizardPreview/);
assert.doesNotMatch(output, /card-demo-|pexels-elle-hughes-2696064|pexels-sarah-chai-7262863/);
if (!diagnostic) assert.doesNotMatch(output, /\/dev\/|DiagnosticReview|WebpTest|DeveloperTools|capture-denied|Track shutdown unconfirmed|camera-[\w-]+\.css|solace-media-benchmark|subtitleDirty/);
console.log(`Verified ${configuration} tools, picker preview, camera and offline assets.`);
