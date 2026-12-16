import assert from 'node:assert/strict';
import { readFileSync, readdirSync, statSync } from 'node:fs';
import { join } from 'node:path';

// Check the actual generateSW output independently of the source glob patterns.
const read = path => readFileSync(join('dist', path), 'utf8');
const manifest = read('sw.js').match(/\.precacheAndRoute\(\[([\s\S]*?)\]/)?.[1];
assert.ok(manifest, 'Missing generated Workbox precache');
const origin = 'https://garden.invalid';
const precache = new Set(Array.from(manifest.matchAll(/\burl:"([^"]+)"/g), match =>
	new URL(match[1], origin).href));
const requests = new Set();
function verify(path, base = '/') {
	const url = new URL(path, origin + base);
	assert.ok(precache.has(url.href), `Missing exact precache entry for ${url.href}`);
	assert.ok(statSync(join('dist', url.pathname)).isFile(), `Missing file for ${url.href}`);
	requests.add(url.pathname);
}

const assets = readdirSync('dist/assets');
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
for (const [, src] of scripts.matchAll(/["'`](\/assets\/(?:branding|img\/garden\/placeholders)\/[^"'`]+)["'`]/g)) {
	verify(src);
}
for (const name of ['wheelbarrow', 'flowers', 'tools', 'veggies']) {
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
