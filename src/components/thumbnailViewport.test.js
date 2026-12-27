import { afterEach, expect, it, vi } from 'vitest';
import { thumbnailViewport } from './thumbnailViewport.js';

afterEach(() => {
	vi.unstubAllGlobals();
	vi.restoreAllMocks();
});

it('bounds reads, drops queued and stale results and releases URLs on exit, error and teardown', async () => {
	let update;
	const disconnect = vi.fn();
	vi.stubGlobal('IntersectionObserver', class {
		constructor(callback) { update = callback; }
		observe() {}
		unobserve() {}
		disconnect = disconnect;
	});
	const create = vi.spyOn(URL, 'createObjectURL').mockImplementation(blob => blob.name);
	const revoke = vi.spyOn(URL, 'revokeObjectURL').mockImplementation(() => {});
	const pending = [];
	const viewport = thumbnailViewport({
		getGridThumbnail: id => new Promise(resolve => pending.push(() => resolve({ name: id }))),
	});
	const tiles = Array.from({ length: 6 }, (_, index) => {
		const target = {}, show = vi.fn();
		const stop = viewport.observe(target, String(index), show);
		return { target, show, stop, isIntersecting: true };
	});
	expect(pending).toHaveLength(0);
	update(tiles);
	expect(pending).toHaveLength(4);
	tiles[5].stop();
	update([{ target: tiles[0].target, isIntersecting: false }]);
	pending.forEach(resolve => resolve());
	await Promise.resolve();
	expect(create).toHaveBeenCalledTimes(3);
	expect(pending).toHaveLength(5);
	update([{ target: tiles[1].target, isIntersecting: false }]);
	viewport.failed(tiles[2].target, '2');
	expect(tiles[2].show).toHaveBeenLastCalledWith(false);
	tiles.slice(0, 5).forEach(tile => tile.stop());
	pending[4]();
	await Promise.resolve();
	expect(create).toHaveBeenCalledTimes(3);
	expect(revoke.mock.calls.flat()).toEqual(['1', '2', '3']);
	expect(disconnect).toHaveBeenCalledOnce();
});
