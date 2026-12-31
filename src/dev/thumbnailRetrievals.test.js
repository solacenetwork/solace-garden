import { afterEach, expect, it, vi } from 'vitest';

const first = '550e8400-e29b-41d4-a716-446655440011';
const second = '550e8400-e29b-41d4-a716-446655440012';

async function setup(enabled = true) {
	vi.stubEnv('VITE_DEV_PERFORMANCE', enabled ? '1' : '0');
	vi.resetModules();
	const { createMediaService } = await import('../services/media.js');
	const { startRetrievals } = await import('./thumbnailRetrievals.js');
	const readPhoto = vi.fn().mockResolvedValue({});
	const media = createMediaService((mode, read) => read({ readPhoto }));
	return { media, readPhoto, startRetrievals };
}

afterEach(() => {
	vi.unstubAllEnvs();
	vi.restoreAllMocks();
});

it('freezes both retrieval paths together and waits for outstanding reads, excluding later requests', async () => {
	const { media, readPhoto, startRetrievals } = await setup();
	const report = vi.fn();
	const clock = vi.spyOn(performance, 'now').mockReturnValue(10);
	const cohort = startRetrievals(report);
	const deferred = Promise.withResolvers();
	readPhoto.mockReturnValueOnce(deferred.promise);
	const offscreen = media.getGridThumbnail(second);
	clock.mockReturnValue(20);
	const visible = media.getThumbnail(first);
	clock.mockReturnValue(30);
	expect(await visible).toEqual({ status: 'missing' });
	const repeated = media.getThumbnail(first);
	clock.mockReturnValue(50);
	await repeated;
	expect(report).not.toHaveBeenCalled();
	clock.mockReturnValue(70);
	cohort.freeze();
	expect(report).toHaveBeenCalledWith({ requests: 3, unique: 2, peak: 2, pending: 1, average: null });
	await media.getGridThumbnail(first);
	clock.mockReturnValue(100);
	deferred.resolve({});
	expect(await offscreen).toBeNull();
	expect(report).toHaveBeenLastCalledWith({ requests: 3, unique: 2, peak: 2, pending: 0, average: 40 });
	await media.getThumbnail(second);
	expect(report).toHaveBeenCalledTimes(2);
});

it('preserves validation and storage failures and stops timing before subsequent browser work', async () => {
	const { media, readPhoto, startRetrievals } = await setup();
	const report = vi.fn();
	const cohort = startRetrievals(report);
	const clock = vi.spyOn(performance, 'now').mockReturnValue(0);
	readPhoto.mockResolvedValueOnce({ metadata: {} });
	const invalid = media.getThumbnail(first);
	clock.mockReturnValue(6);
	expect(await invalid).toEqual({ status: 'invalid' });
	readPhoto.mockRejectedValueOnce(new Error('read failed'));
	const failed = media.getGridThumbnail(second);
	clock.mockReturnValue(10);
	await expect(failed).rejects.toThrow('read failed');
	clock.mockReturnValue(1000);
	cohort.freeze();
	expect(report).toHaveBeenCalledWith({ requests: 2, unique: 2, peak: 1, pending: 0, average: 5 });
	expect(() => media.getThumbnail('bad')).toThrow();
});

it('discards previous navigation completions and reports an empty cohort immediately', async () => {
	const { media, readPhoto, startRetrievals } = await setup();
	const old = vi.fn();
	const previous = startRetrievals(old);
	const deferred = Promise.withResolvers();
	readPhoto.mockReturnValueOnce(deferred.promise);
	const pending = media.getThumbnail(first);
	previous.freeze();
	previous.cancel();
	const report = vi.fn();
	const next = startRetrievals(report);
	deferred.resolve({});
	await pending;
	next.freeze();
	expect(old).toHaveBeenCalledOnce();
	expect(report).toHaveBeenCalledWith({ requests: 0, unique: 0, peak: 0, pending: 0, average: null });
});

it('leaves service methods uninstrumented without opt-in', async () => {
	const { media, startRetrievals } = await setup(false);
	const report = vi.fn();
	const cohort = startRetrievals(report);
	await media.getThumbnail(first);
	await media.getGridThumbnail(second);
	cohort.freeze();
	expect(report).toHaveBeenCalledWith(expect.objectContaining({ requests: 0 }));
});
