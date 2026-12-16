import { describe, expect, it } from 'vitest';
import { verifyPrecacheRevisions } from './precacheRevisions.js';

describe('production Workbox revisions', () => {
	const svg = 'assets/img/garden/placeholders/flowers.svg';
	const entry = (path, revision) => `{url:"${path}",revision:${JSON.stringify(revision)}}`;

	it('checks stable URLs against the emitted bytes and rejects stale revisions', () => {
		const manifest = entry(svg, '900150983cd24fb0d6963f7d28e17f72');
		expect(verifyPrecacheRevisions(manifest, () => Buffer.from('abc')).size).toBe(1);
		expect(() => verifyPrecacheRevisions(manifest, () => Buffer.from('abcd'))).toThrow(svg);
	});

	it('rejects an unversioned static file alongside a valid hashed bundle', () => {
		const manifest = [entry('assets/index-aB_12-34.js', null), entry(svg, null)].join(',');
		expect(() => verifyPrecacheRevisions(manifest, () => Buffer.from('abc'))).toThrow(svg);
	});

	it('fails when a revision is omitted instead of silently skipping the entry', () => {
		const manifest = entry('assets/index-aB_12-34.js', null) + ',{url:"index.html"}';
		expect(() => verifyPrecacheRevisions(manifest, () => Buffer.from('abc'))).toThrow('Unrecognized');
	});
});
