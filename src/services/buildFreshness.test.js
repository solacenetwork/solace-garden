import { describe, expect, it, vi } from 'vitest';
import {
	BUILD_FRESHNESS_STATUS,
	BuildFreshnessError,
	checkBuildFreshness,
	compareBuildFreshness,
	createInitialBuildFreshness,
	fetchDeployedBuildInfo,
	validateProductionBuildInfo,
} from './buildFreshness.js';

const RUNNING = Object.freeze({
	version: '0.0.3-alpha',
	configuration: 'production',
	buildId: '20261130-215050-8fe3d468',
	builtAt: '2026-11-30T21:50:50.290Z',
	gitCommit: '751e03fb6dd2b7e3fa6538d9f6dff6e9de59790f',
	gitDirty: false,
});
const CHECKED_AT = '2026-11-30T22:00:00.000Z';

function response(body, options = {}) {
	return new Response(typeof body === 'string' ? body : JSON.stringify(body), {
		status: options.status ?? 200,
		headers: { 'content-type': options.contentType ?? 'application/json' },
	});
}

function redirectedResponse(body) {
	return {
		ok: true,
		status: 200,
		redirected: true,
		headers: { get: () => 'application/json' },
		text: async () => JSON.stringify(body),
	};
}

describe('production build metadata validation', () => {
	it('accepts and freezes valid five-property production metadata', () => {
		const validated = validateProductionBuildInfo({ ...RUNNING, ignored: 'value' });
		expect(validated).toEqual(RUNNING);
		expect(Object.isFrozen(validated)).toBe(true);
	});

	it.each([
		[{ ...RUNNING, gitDirty: true }],
		[{ ...RUNNING, gitCommit: null, gitDirty: null }],
	])('accepts dirty and unknown Git state', (metadata) => {
		expect(validateProductionBuildInfo(metadata)).toEqual(metadata);
	});

	it.each([
		[null, 'invalid-metadata-object'],
		[[], 'invalid-metadata-object'],
		[{ ...RUNNING, version: undefined }, 'invalid-version'],
		[{ ...RUNNING, buildId: 'invalid' }, 'invalid-build-id'],
		[{ ...RUNNING, builtAt: '2026-02-30T21:50:50.290Z' }, 'invalid-built-at'],
		[{ ...RUNNING, builtAt: '2026-11-30T21:50:50Z' }, 'invalid-built-at'],
		[{ ...RUNNING, builtAt: '2026-11-30T21:50:51.290Z' }, 'inconsistent-build-timestamp'],
		[{ ...RUNNING, gitCommit: 'A'.repeat(40) }, 'invalid-git-commit'],
		[{ ...RUNNING, gitCommit: 'a'.repeat(39) }, 'invalid-git-commit'],
		[{ ...RUNNING, configuration: 'preview' }, 'invalid-configuration'],
		[{ ...RUNNING, gitDirty: 0 }, 'invalid-git-dirty'],
		[{ ...RUNNING, configuration: 'development', buildId: 'development', builtAt: null }, 'development-metadata'],
	])('rejects invalid metadata %#', (metadata, code) => {
		expect(() => validateProductionBuildInfo(metadata)).toThrow(expect.objectContaining({ code }));
	});

	it.each(['version', 'configuration', 'buildId', 'builtAt', 'gitCommit', 'gitDirty'])('requires %s', (property) => {
		const metadata = { ...RUNNING };
		delete metadata[property];
		expect(() => validateProductionBuildInfo(metadata))
			.toThrow(expect.objectContaining({ code: 'missing-metadata-property' }));
	});
});

describe('build freshness comparison', () => {
	it('starts production checks as unknown and development checks as development', () => {
		expect(createInitialBuildFreshness(RUNNING).status).toBe(BUILD_FRESHNESS_STATUS.UNKNOWN);
		expect(createInitialBuildFreshness({ ...RUNNING, buildId: 'development' }).status)
			.toBe(BUILD_FRESHNESS_STATUS.DEVELOPMENT);
	});

	it('reports identical metadata as current', () => {
		expect(compareBuildFreshness(RUNNING, { ...RUNNING }, { checkedAt: CHECKED_AT }))
			.toMatchObject({ status: BUILD_FRESHNESS_STATUS.CURRENT, checkedAt: CHECKED_AT });
	});

	it.each([
		['version', '0.0.4-alpha'],
		['configuration', 'diagnostic'],
		['builtAt', '2026-11-30T21:50:50.291Z'],
		['gitCommit', null],
		['gitDirty', true],
	])('does not call matching build IDs current when %s conflicts', (property, value) => {
		const compared = compareBuildFreshness(RUNNING, { ...RUNNING, [property]: value }, { checkedAt: CHECKED_AT });
		expect(compared).toMatchObject({
			status: BUILD_FRESHNESS_STATUS.UNABLE_TO_CHECK,
			failureCode: 'inconsistent-build-identity',
		});
	});

	it.each([
		['20261201-000000-11111111', '2026-12-01T00:00:00.000Z', '0.0.3-alpha', BUILD_FRESHNESS_STATUS.OLDER_BUILD_RUNNING],
		['20261129-000000-11111111', '2026-11-29T00:00:00.000Z', '0.0.3-alpha', BUILD_FRESHNESS_STATUS.NEWER_BUILD_RUNNING],
		['20261130-215050-11111111', RUNNING.builtAt, '0.0.3-alpha', BUILD_FRESHNESS_STATUS.DIFFERENT_BUILD],
		['20261201-000000-22222222', '2026-12-01T00:00:00.000Z', '0.0.4-alpha', BUILD_FRESHNESS_STATUS.OLDER_BUILD_RUNNING],
	])('compares deployed build %s by parsed timestamp', (buildId, builtAt, version, status) => {
		const deployed = { ...RUNNING, version, buildId, builtAt };
		expect(compareBuildFreshness(RUNNING, deployed, { checkedAt: CHECKED_AT }).status).toBe(status);
	});

	it('does not compare development metadata', () => {
		const development = { version: RUNNING.version, configuration: 'development', buildId: 'development', builtAt: null, gitCommit: null, gitDirty: null };
		expect(compareBuildFreshness(development, RUNNING).status).toBe(BUILD_FRESHNESS_STATUS.DEVELOPMENT);
	});
});

describe('deployed build network check', () => {
	it('fetches valid metadata with network-only same-origin options', async () => {
		const fetchFn = vi.fn().mockResolvedValue(response(RUNNING));
		await expect(fetchDeployedBuildInfo({ fetchFn })).resolves.toEqual(RUNNING);
		expect(fetchFn).toHaveBeenCalledWith('/build-info.json', expect.objectContaining({
			cache: 'no-store',
			credentials: 'same-origin',
			redirect: 'error',
			signal: expect.any(AbortSignal),
		}));
	});

	it.each([
		['HTTP errors', response('missing', { status: 404 }), 'http-error'],
		['authentication errors', response('unauthorized', { status: 401 }), 'authentication-error'],
		['redirects', redirectedResponse(RUNNING), 'unexpected-redirect'],
		['HTML fallbacks', response('<!doctype html><title>Garden</title>', { contentType: 'text/html' }), 'html-response'],
		['invalid JSON', response('{not-json'), 'invalid-json'],
		['invalid metadata', response({ ...RUNNING, buildId: 'bad' }), 'invalid-build-id'],
	])('rejects %s', async (_description, fetchResponse, code) => {
		await expect(fetchDeployedBuildInfo({ fetchFn: vi.fn().mockResolvedValue(fetchResponse) }))
			.rejects.toMatchObject({ code });
	});

	it('distinguishes request timeout', async () => {
		const fetchFn = vi.fn((_url, { signal }) => new Promise((_resolve, reject) => {
			signal.addEventListener('abort', () => reject(new DOMException('Aborted', 'AbortError')));
		}));
		await expect(fetchDeployedBuildInfo({ fetchFn, timeoutMs: 5 }))
			.rejects.toMatchObject({ code: 'timeout' });
	});

	it('allows consumer cancellation', async () => {
		const consumer = new AbortController();
		const fetchFn = vi.fn((_url, { signal }) => new Promise((_resolve, reject) => {
			signal.addEventListener('abort', () => reject(new DOMException('Aborted', 'AbortError')));
		}));
		const request = fetchDeployedBuildInfo({ fetchFn, signal: consumer.signal });
		consumer.abort();
		await expect(request).rejects.toMatchObject({ code: 'canceled' });
	});

	it('maps failed checks using the browser offline indicator', async () => {
		const fetchFn = vi.fn().mockRejectedValue(new TypeError('network failed'));
		await expect(checkBuildFreshness({
			runningBuildInfo: RUNNING, production: true, fetchFn,
			navigatorObject: { onLine: false }, now: () => CHECKED_AT,
		})).resolves.toMatchObject({ status: BUILD_FRESHNESS_STATUS.OFFLINE, failureCode: 'network-error' });
		await expect(checkBuildFreshness({
			runningBuildInfo: RUNNING, production: true, fetchFn,
			navigatorObject: { onLine: true }, now: () => CHECKED_AT,
		})).resolves.toMatchObject({ status: BUILD_FRESHNESS_STATUS.UNABLE_TO_CHECK });
	});

	it('uses a successful response despite an offline browser indicator', async () => {
		await expect(checkBuildFreshness({
			runningBuildInfo: RUNNING,
			production: true,
			fetchFn: vi.fn().mockResolvedValue(response(RUNNING)),
			navigatorObject: { onLine: false },
			now: () => CHECKED_AT,
		})).resolves.toMatchObject({ status: BUILD_FRESHNESS_STATUS.CURRENT });
	});

	it('does not fetch in development mode', async () => {
		const fetchFn = vi.fn();
		const development = { version: RUNNING.version, configuration: 'development', buildId: 'development', builtAt: null, gitCommit: null, gitDirty: null };
		await expect(checkBuildFreshness({ runningBuildInfo: development, production: false, fetchFn }))
			.resolves.toMatchObject({ status: BUILD_FRESHNESS_STATUS.DEVELOPMENT, checkedAt: null });
		expect(fetchFn).not.toHaveBeenCalled();
	});

	it('propagates cancellation so consumers can discard obsolete checks', async () => {
		const consumer = new AbortController();
		consumer.abort();
		await expect(checkBuildFreshness({
			runningBuildInfo: RUNNING, production: true, signal: consumer.signal,
			fetchFn: vi.fn().mockRejectedValue(new DOMException('Aborted', 'AbortError')),
		})).rejects.toBeInstanceOf(BuildFreshnessError);
	});
});

describe('check completion and cancellation regressions', () => {
	it.each([true, false])('records completion time for success=%s', async (success) => {
		let finish;
		let time = '2026-11-30T22:00:00.000Z';
		const request = checkBuildFreshness({
			runningBuildInfo: RUNNING, production: true, now: () => time,
			fetchFn: () => new Promise((resolve, reject) => { finish = success ? () => resolve(response(RUNNING)) : () => reject(new Error('network')); }),
		});
		time = '2026-11-30T22:00:05.000Z';
		finish();
		expect((await request).checkedAt).toBe(time);
	});

	it.each(['network', 'validation', 'success'])('consumer cancellation wins over timeout and late %s', async (outcome) => {
		vi.useFakeTimers();
		try {
			const controller = new AbortController();
			let finish;
			const request = fetchDeployedBuildInfo({ signal: controller.signal, timeoutMs: 5,
				fetchFn: () => new Promise((resolve, reject) => {
					finish = () => outcome === 'network' ? reject(new Error('late')) : resolve(response(outcome === 'success' ? RUNNING : {}));
				}),
			});
			await vi.advanceTimersByTimeAsync(5);
			controller.abort();
			finish();
			await expect(request).rejects.toMatchObject({ code: 'canceled' });
		} finally { vi.useRealTimers(); }
	});
});
