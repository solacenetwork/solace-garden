import { afterEach, expect, it, vi } from 'vitest';
import { checkCapacity, photoUsage, setPhotoLimit } from './photoStorage.js';

afterEach(() => vi.unstubAllGlobals());

it('uses decimal steps, warns inclusively and rejects reductions below measured usage', async () => {
	const values = new Map();
	vi.stubGlobal('localStorage', { getItem: key => values.get(key), setItem: (key, value) => values.set(key, value) });
	const storage = { photoBytes: async () => 100_000_001 };
	expect(photoUsage(239_999_999)).toMatchObject({ limitMB: 300, warning: false });
	expect(photoUsage(240_000_000).warning).toBe(true);
	for (const limit of [0, 99, 150, '200', Infinity]) {
		await expect(setPhotoLimit(storage, limit)).rejects.toMatchObject({ code: 'INVALID_PHOTO_LIMIT' });
	}
	await setPhotoLimit(storage, 200);
	await expect(setPhotoLimit(storage, 100)).rejects.toMatchObject({ code: 'PHOTO_LIMIT' });
	expect(photoUsage(0).limitMB).toBe(200);
	storage.photoBytes = async () => 100_000_000;
	await setPhotoLimit(storage, 100);
	storage.photoBytes = async () => 99_999_990;
	expect(await checkCapacity(storage, 10, {})).toMatchObject({ remainingBytes: 0, warning: true });
	await expect(checkCapacity(storage, 11, {})).rejects.toMatchObject({ code: 'PHOTO_LIMIT' });
});

it.each([1, 30_000_000])('protects the greater of 50 MB or twice %i without charging stored photos twice', async size => {
	const storage = { photoBytes: async () => 100, gardenBytes: async () => size };
	const estimate = { quota: Math.max(50_000_000, size * 2) + 110, usage: 100 };
	vi.stubGlobal('navigator', { storage: { estimate: async () => estimate } });
	await checkCapacity(storage, 10, {});
	await expect(checkCapacity(storage, 11, {})).rejects.toMatchObject({ code: 'GARDEN_SPACE' });
	estimate.quota = 0;
	await expect(checkCapacity(storage, 1, {})).rejects.toMatchObject({ code: 'GARDEN_SPACE' });
	estimate.quota = NaN;
	await checkCapacity(storage, 1, {});
});

it('recalculates Garden protection during estimate outages and honors lower readings after recovery', async () => {
	const estimate = vi.fn()
		.mockResolvedValueOnce({ quota: 60_000_100, usage: 0 })
		.mockResolvedValueOnce({ quota: NaN, usage: 0 })
		.mockResolvedValueOnce({ quota: 50_000_000, usage: 0 });
	vi.stubGlobal('navigator', { storage: { estimate } });
	const storage = { gardenBytes: vi.fn().mockResolvedValueOnce(1).mockResolvedValueOnce(31_000_000).mockResolvedValueOnce(1) };
	const batch = { usage: photoUsage(100), free: null };
	await checkCapacity(storage, 10, batch);
	await expect(checkCapacity(storage, 10, batch)).rejects.toMatchObject({ code: 'GARDEN_SPACE' });
	await expect(checkCapacity(storage, 10, batch)).rejects.toMatchObject({ code: 'GARDEN_SPACE' });
	expect(storage.gardenBytes).toHaveBeenCalledTimes(3);
});
