import { afterEach, expect, it, vi } from 'vitest';
import { measureThumbnails } from './DevPerformanceFooter.jsx';

afterEach(() => {
	vi.useRealTimers();
	vi.unstubAllGlobals();
	vi.restoreAllMocks();
});

function tile(image, pending = false) {
	return {
		image, pending,
		querySelector(selector) {
			if (selector === '[data-dev-photo-pending]') return this.pending;
			if (selector === 'img[src^="blob:"]') return this.image;
		},
	};
}

function snapshot(...slots) {
	const callbacks = {};
	for (const name of ['IntersectionObserver', 'MutationObserver']) {
		vi.stubGlobal(name, class {
			constructor(callback) { callbacks[name] = callback; }
			observe() {}
			unobserve() {}
			disconnect() {}
		});
	}
	const report = vi.fn();
	const cancel = measureThumbnails({ querySelectorAll: () => slots, contains: () => true }, '.tile', 100, report);
	callbacks.IntersectionObserver?.(slots.map(target => ({
		target, isIntersecting: true, intersectionRatio: target.offscreen ? 0 : 0.25,
	})));
	return { report, cancel, change: callbacks.MutationObserver };
}

it('times the final successful decode from navigation, excluding clipped, missing and fallback images', async () => {
	const now = vi.spyOn(performance, 'now').mockReturnValue(110);
	const clipped = { decode: vi.fn() };
	const cached = { complete: true, decode: vi.fn().mockResolvedValue() };
	const delayed = tile(null, true);
	const missing = tile(null, true);
	const { report, change } = snapshot(tile(cached), { ...tile(clipped), offscreen: true },
		tile(), delayed, missing, tile({ decode: vi.fn().mockRejectedValue(new Error()) }));
	await Promise.resolve();
	expect(cached.decode).toHaveBeenCalledOnce();
	expect(clipped.decode).not.toHaveBeenCalled();
	expect(report).not.toHaveBeenCalled();
	const decode = Promise.withResolvers();
	delayed.image = { decode: () => decode.promise };
	change();
	now.mockReturnValue(145);
	decode.resolve();
	await Promise.resolve();
	expect(report).not.toHaveBeenCalled();
	now.mockReturnValue(190);
	missing.pending = false;
	change();
	expect(report).toHaveBeenCalledWith({ count: 2, elapsed: 45, incomplete: false });
});

it('settles empty pages and placeholder-only views', () => {
	for (const { report } of [snapshot(), snapshot(tile())]) {
		expect(report).toHaveBeenCalledWith({ count: 0, elapsed: null, incomplete: false });
	}
});

it('ignores late decode results after navigation', async () => {
	const { cancel, report } = snapshot(tile({ decode: async () => {} }));
	cancel();
	await Promise.resolve();
	expect(report).not.toHaveBeenCalled();
});

it('bounds stalled storage reads without inventing a completion time', () => {
	vi.useFakeTimers();
	const { report } = snapshot(tile(null, true));
	vi.runAllTimers();
	expect(report).toHaveBeenCalledWith({ count: 0, elapsed: null, incomplete: true });
});

it('uses document time zero, then a fresh navigation timestamp or router fallback', async () => {
	const route = { url: '/gardens' };
	const next = { current: null };
	let mount;
	vi.stubEnv('VITE_DEV_PERFORMANCE', '1');
	vi.stubGlobal('window', { navigation: new EventTarget() });
	vi.doMock('preact-iso', () => ({ useLocation: () => route }));
	vi.doMock('preact/hooks', () => ({
		useRef: () => next,
		useLayoutEffect: effect => { mount = effect; },
		useMemo: compute => compute(),
	}));
	vi.resetModules();
	try {
		const { PerformanceNavigation } = await import('./DevPerformanceFooter.jsx');
		const render = () => PerformanceNavigation({}).props.value;
		expect(render()).toEqual({ type: 'Full reload', start: 0 });
		const cleanup = mount();
		const event = Object.assign(new Event('navigate'), { destination: { url: 'https://example.test/photos' } });
		window.navigation.dispatchEvent(event);
		route.url = '/photos';
		expect(render()).toEqual({ type: 'SPA', start: event.timeStamp });
		cleanup();
		vi.spyOn(performance, 'now').mockReturnValue(567);
		route.url = '/gardens';
		expect(render()).toEqual({ type: 'SPA', start: 567 });
	} finally {
		vi.doUnmock('preact/hooks');
		vi.doUnmock('preact-iso');
		vi.unstubAllEnvs();
	}
});
