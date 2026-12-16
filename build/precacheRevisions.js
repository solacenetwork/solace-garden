import assert from 'node:assert/strict';
import { createHash } from 'node:crypto';

// Vite emits these directly under assets/. Public graphics and data share
// that directory but keep stable URLs and need Workbox content revisions.
export const hashedAsset = /^assets\/[^/]+-[\w-]{8}\.(?:js|css|woff2?)$/;

export function verifyPrecacheRevisions(manifest, readBytes) {
	const entries = new Map();
	for (const [, url, revision] of manifest.matchAll(/\{url:"([^"]+)",revision:(null|"[^"]*")\}/g)) {
		assert.ok(!entries.has(url), `Duplicate precache URL: ${url}`);
		const bytes = readBytes(url);
		// Match the installed Workbox build's content digest for stable URLs.
		const expected = hashedAsset.test(url) ? null : createHash('md5').update(bytes).digest('hex');
		assert.equal(JSON.parse(revision), expected, `Incorrect precache revision: ${url}`);
		entries.set(url, expected);
	}
	assert.ok(entries.size && entries.size === manifest.split('},{').length, 'Unrecognized Workbox precache entry');
	return entries;
}
